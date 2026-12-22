// Build a new PDF from a list of page references: merge, reorder, rotate, delete, extract and split
// are all this one operation. A reference is "page 7 of file B, turned 90 degrees".
//
// The pages are copied with pdf-lib (copyPages) and the file is saved with our packed writer. PDFium's
// own page import was tried first and kept less: it drops a link's destination, the bookmarks and the
// list of form fields. Neither tool keeps links, bookmarks or fields when it copies, so this file
// puts them back for the pages that stay, and says what it could not keep. Text, fonts and pictures
// are copied as they are, never redrawn.
//
// One source file is held in memory at a time. Files that are signed, or locked by their author, are
// refused, as the compressor refuses them.
import {
  PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFObject, PDFPage, PDFRef, PDFStream,
  PDFString, degrees,
} from '@cantoo/pdf-lib';
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import { openPdf, REFUSAL_MESSAGES, type PdfRefusal } from './guard';
import { savePacked } from './writer';

export interface SourceFile { name: string; bytes: Uint8Array; password?: string }

/** One page of the new file: page `page` (from 0) of source file number `source`, turned clockwise
 *  by `rotate` degrees (a multiple of 90) on top of the turn it already has. */
export interface PageRef { source: number; page: number; rotate?: number }

export interface BuildOptions {
  /** Put this password on the new file (open and edit), for when the screen asks to keep it. The
   *  engine never carries a password over on its own. */
  outputPassword?: string;
  /** Build from a signed file anyway. Its signature cannot survive, and is removed and reported. */
  allowSigned?: boolean;
  /** Refuse when the files together are bigger than this many bytes. */
  maxTotalBytes?: number;
}

export type BuildError = PdfRefusal | 'bad-reference' | 'empty' | 'too-big' | 'failed';

export const BUILD_MESSAGES: Record<BuildError, string> = {
  ...REFUSAL_MESSAGES,
  'bad-reference': 'One of the pages asked for is not in the file.',
  empty: 'There are no pages to put in the file.',
  'too-big': 'These files are too big to put together on this device.',
  failed: 'Something went wrong making the file. Try it again, or try another copy of the file.',
};

export type BuildResult =
  | {
    status: 'ok'; bytes: Uint8Array; pages: number;
    /** What carried over, in plain sentences, only for what the files had. */
    kept: string[];
    /** What did not carry over, or was changed. Empty when nothing was lost. */
    lost: string[];
  }
  | { status: 'error'; error: BuildError; message: string; /** The source file at fault, when one is. */ source?: number };

const fail = (error: BuildError, source?: number): BuildResult => ({ status: 'error', error, message: BUILD_MESSAGES[error], source });

const N = PDFName.of;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const turn = (deg: number) => ((((Math.round(deg / 90) * 90) % 360) + 360) % 360);

type Ctx = PDFDocument['context'];

const dictOf = (ctx: Ctx, v: PDFObject | undefined): PDFDict | undefined => {
  const x = v && ctx.lookup(v);
  return x instanceof PDFDict ? x : undefined;
};
const arrayOf = (ctx: Ctx, v: PDFObject | undefined): PDFArray | undefined => {
  const x = v && ctx.lookup(v);
  return x instanceof PDFArray ? x : undefined;
};
const nameOf = (ctx: Ctx, v: PDFObject | undefined): string | undefined => {
  const x = v && ctx.lookup(v);
  return x instanceof PDFName ? x.decodeText() : undefined;
};
const bytesKey = (x: PDFString | PDFHexString) => Array.from(x.asBytes()).join(',');

/** What one source file needs said about it, found while it was open. */
interface SourceFacts {
  links: number; removedLinks: number; otherAnnots: number;
  fields: number; signaturesRemoved: number; hadXfa: boolean;
  outline: OutlineItem[]; outlineItems: number;
  lost: Set<string>;
}

interface OutlineItem {
  title: PDFObject; page: number; rest: PDFObject[]; open: boolean;
  colour?: PDFObject; flags?: PDFObject; children: OutlineItem[];
}

// ---- Reading a source file ----

/** All named destinations of a file, name to destination, read lazily (a name tree can be large). */
function namedDests(ctx: Ctx, catalog: PDFDict) {
  let map: Map<string, PDFObject> | undefined;
  const build = () => {
    map = new Map();
    const old = dictOf(ctx, catalog.get(N('Dests')));
    if (old) for (const [k, v] of old.entries()) map.set(`n:${k.decodeText()}`, v);
    // Each node once: a crafted file can list the same node many times at every level.
    const seen = new Set<PDFDict>();
    const walk = (node: PDFDict | undefined, depth: number) => {
      if (!node || depth > 12 || map!.size > 100_000 || seen.has(node) || seen.size > 100_000) return;
      seen.add(node);
      const names = arrayOf(ctx, node.get(N('Names')));
      if (names) for (let i = 0; i + 1 < names.size(); i += 2) {
        const k = ctx.lookup(names.get(i));
        if (k instanceof PDFString || k instanceof PDFHexString) map!.set(`s:${bytesKey(k)}`, names.get(i + 1));
      }
      const kids = arrayOf(ctx, node.get(N('Kids')));
      if (kids) for (let i = 0; i < kids.size(); i++) walk(dictOf(ctx, kids.get(i)), depth + 1);
    };
    walk(dictOf(ctx, dictOf(ctx, catalog.get(N('Names')))?.get(N('Dests'))), 0);
  };
  return (key: PDFObject): PDFArray | undefined => {
    if (!map) build();
    const k = ctx.lookup(key);
    let v: PDFObject | undefined;
    if (k instanceof PDFName) v = map!.get(`n:${k.decodeText()}`);
    else if (k instanceof PDFString || k instanceof PDFHexString) v = map!.get(`s:${bytesKey(k)}`);
    const x = v && ctx.lookup(v);
    if (x instanceof PDFArray) return x;
    if (x instanceof PDFDict) return arrayOf(ctx, x.get(N('D')));
    return undefined;
  };
}

/** The explicit destination of a Dest value or a GoTo action's D: an array whose first item is a page. */
function explicitDest(ctx: Ctx, value: PDFObject | undefined, named: (k: PDFObject) => PDFArray | undefined): PDFArray | undefined {
  if (!value) return undefined;
  const x = ctx.lookup(value);
  return x instanceof PDFArray ? x : x ? named(x) : undefined;
}

/** Bookmarks of a file as a tree, each with the page it opens, counted from 0. Read before anything
 *  else is changed. Items whose destination is not a page of this file are left out. */
function readOutline(ctx: Ctx, catalog: PDFDict, pageOf: (ref: PDFObject | undefined) => number | undefined, named: (k: PDFObject) => PDFArray | undefined) {
  let count = 0;
  const seen = new Set<string>();
  const readLevel = (first: PDFObject | undefined, depth: number): OutlineItem[] => {
    const out: OutlineItem[] = [];
    let cur = first;
    while (cur && count < 20_000 && depth < 24) {
      const key = cur instanceof PDFRef ? cur.tag : undefined;
      if (key) { if (seen.has(key)) break; seen.add(key); }
      const d = dictOf(ctx, cur);
      if (!d) break;
      count++;
      const action = dictOf(ctx, d.get(N('A')));
      const dest = explicitDest(ctx, d.get(N('Dest')) ?? (nameOf(ctx, action?.get(N('S'))) === 'GoTo' ? action?.get(N('D')) : undefined), named);
      const page = dest ? pageOf(dest.get(0)) : undefined;
      const children = readLevel(d.get(N('First')), depth + 1);
      if (page !== undefined || children.length) {
        const count = ctx.lookup(d.get(N('Count')));
        out.push({
          title: d.get(N('Title')) ?? PDFString.of(''), page: page ?? -1, rest: dest ? dest.asArray().slice(1) : [],
          open: !(count instanceof PDFNumber && count.asNumber() < 0), colour: d.get(N('C')), flags: d.get(N('F')), children,
        });
      }
      cur = d.get(N('Next'));
    }
    return out;
  };
  const root = dictOf(ctx, catalog.get(N('Outlines')));
  const items = root ? readLevel(root.get(N('First')), 0) : [];
  return { items, total: count };
}

/** Facts about what the file has that the copy cannot carry, for the "lost" list. */
function foreignFeatures(ctx: Ctx, catalog: PDFDict): Set<string> {
  const lost = new Set<string>();
  const names = dictOf(ctx, catalog.get(N('Names')));
  if (catalog.get(N('StructTreeRoot'))) lost.add('The tags that tell screen readers the reading order were not kept.');
  if (catalog.get(N('PageLabels'))) lost.add('Custom page numbers (such as i, ii, iii) were not kept.');
  if (names?.get(N('EmbeddedFiles'))) lost.add('Files attached to the document were not kept.');
  if (names?.get(N('JavaScript'))) lost.add('Scripts in the document were not kept.');
  if (catalog.get(N('OCProperties'))) lost.add('The settings for showing and hiding layers were not kept.');
  if (catalog.get(N('Threads'))) lost.add('Article threads were not kept.');
  if (names?.get(N('Dests')) || catalog.get(N('Dests'))) lost.add('Named destinations, which other documents can link to, were not kept.');
  return lost;
}

/** Rewrites the open file, in memory, so that copying its chosen pages brings along only what
 *  belongs with them. Links to pages that are staying are marked with their page number, to be
 *  pointed at the new pages after the copy. Anything that would pull in a page that is going is cut. */
function prepareSource(src: PDFDocument, keep: Set<number>, allowSigned: boolean): SourceFacts {
  const ctx = src.context, catalog = src.catalog;
  const pages = src.getPages();
  const indexOfRef = new Map(pages.map((p, i) => [p.ref.tag, i]));
  const pageOf = (ref: PDFObject | undefined) => (ref instanceof PDFRef ? indexOfRef.get(ref.tag) : undefined);
  const named = namedDests(ctx, catalog);
  const facts: SourceFacts = {
    links: 0, removedLinks: 0, otherAnnots: 0, fields: 0, signaturesRemoved: 0, hadXfa: false,
    outline: [], outlineItems: 0, lost: foreignFeatures(ctx, catalog),
  };
  const { items, total } = readOutline(ctx, catalog, pageOf, named);
  facts.outline = items;
  facts.outlineItems = total;

  const acro = dictOf(ctx, catalog.get(N('AcroForm')));
  facts.hadXfa = !!acro?.get(N('XFA'));

  /** Points a destination at the page by number if that page stays; false when it does not. */
  const retarget = (holder: PDFDict, key: PDFName): boolean => {
    const arr = explicitDest(ctx, holder.get(key), named);
    const idx = pageOf(arr?.get(0));
    if (!arr || idx === undefined || !keep.has(idx)) return false;
    holder.set(key, ctx.obj([PDFNumber.of(idx), ...arr.asArray().slice(1)]));
    return true;
  };

  const fieldType = (d: PDFDict, depth = 0): string | undefined => {
    const own = nameOf(ctx, d.get(N('FT')));
    if (own || depth > 16) return own;
    const parent = dictOf(ctx, d.get(N('Parent')));
    return parent ? fieldType(parent, depth + 1) : undefined;
  };

  const keptWidgets = new Set<string>();
  for (const i of keep) {
    const leaf = pages[i].node;
    const annots = leaf.lookupMaybe(N('Annots'), PDFArray);
    if (!annots) continue;
    leaf.delete(N('B')); // article beads point back at pages
    const stay: PDFObject[] = [];
    for (let k = 0; k < annots.size(); k++) {
      const entry = annots.get(k);
      const a = dictOf(ctx, entry);
      if (!a) continue;
      const subtype = nameOf(ctx, a.get(N('Subtype')));
      if (subtype === 'Widget' && fieldType(a) === 'Sig' && allowSigned) { facts.signaturesRemoved++; continue; }
      a.delete(N('P')); // would pull in a second copy of the page; set again after the copy
      let drop = false;
      if (a.has(N('Dest')) && !retarget(a, N('Dest'))) {
        a.delete(N('Dest'));
        if (subtype === 'Link') { facts.removedLinks++; drop = !a.has(N('A')); }
      }
      const action = dictOf(ctx, a.get(N('A')));
      if (action && nameOf(ctx, action.get(N('S'))) === 'GoTo' && !retarget(action, N('D'))) {
        a.delete(N('A'));
        if (subtype === 'Link') { facts.removedLinks++; drop = !a.has(N('Dest')); }
      }
      if (drop) continue;
      if (subtype === 'Link') facts.links++;
      else if (subtype === 'Widget') { if (entry instanceof PDFRef) keptWidgets.add(entry.tag); }
      else if (subtype !== 'Popup') facts.otherAnnots++;
      stay.push(entry);
    }
    leaf.set(N('Annots'), ctx.obj(stay));
  }

  // Form fields: cut every field tree back to the widgets on the pages that stay, so that copying
  // a widget does not drag in its sister widgets on other pages.
  if (acro && keptWidgets.size) {
    const roots = arrayOf(ctx, acro.get(N('Fields')));
    // Each field once, remembering its answer: a crafted file can list the same field many times.
    const done = new Map<PDFDict, boolean>();
    const prune = (entry: PDFObject, depth: number): boolean => {
      const d = dictOf(ctx, entry);
      if (!d || depth > 16) return false;
      const known = done.get(d);
      if (known !== undefined) return known;
      done.set(d, false); // a field that lists itself again stays out
      const kids = arrayOf(ctx, d.get(N('Kids')));
      if (!kids) {
        const keep = entry instanceof PDFRef && keptWidgets.has(entry.tag);
        done.set(d, keep);
        return keep;
      }
      const stay = kids.asArray().filter((kid) => prune(kid, depth + 1));
      d.set(N('Kids'), ctx.obj(stay));
      done.set(d, stay.length > 0);
      return stay.length > 0;
    };
    if (roots) for (const r of roots.asArray()) if (prune(r, 0)) facts.fields++;
    // The form's shared fonts and default text style travel on the first page that stays.
    const first = pages[Math.min(...keep)].node;
    for (const key of ['DR', 'DA', 'NeedAppearances']) {
      const v = acro.get(N(key));
      if (v) first.set(N(`Scalir${key}`), v);
    }
  }
  return facts;
}

// ---- Putting it together ----

/** Sets every page link's destination page number to the page it now is. */
function pointLinksAtNewPages(out: PDFDocument, copied: Map<number, PDFPage>) {
  const ctx = out.context;
  const fix = (holder: PDFDict, key: PDFName) => {
    const arr = arrayOf(ctx, holder.get(key));
    const n = arr && ctx.lookup(arr.get(0));
    if (!arr || !(n instanceof PDFNumber)) return;
    const page = copied.get(n.asNumber());
    if (page) arr.set(0, page.ref);
  };
  for (const [, page] of copied) {
    const annots = page.node.lookupMaybe(N('Annots'), PDFArray);
    if (!annots) continue;
    for (let k = 0; k < annots.size(); k++) {
      const a = dictOf(ctx, annots.get(k));
      if (!a) continue;
      a.set(N('P'), page.ref);
      if (a.has(N('Dest'))) fix(a, N('Dest'));
      const action = dictOf(ctx, a.get(N('A')));
      if (action && nameOf(ctx, action.get(N('S'))) === 'GoTo') fix(action, N('D'));
    }
  }
}

/** Removes everything the file no longer reaches, such as a page that was only a link's target. */
function dropUnreachable(pdf: PDFDocument) {
  const ctx = pdf.context;
  const seen = new Set<number>();
  const stack: PDFObject[] = [];
  const t = ctx.trailerInfo;
  for (const root of [t.Root, t.Info, t.Encrypt]) if (root) stack.push(root);
  while (stack.length) {
    const o = stack.pop()!;
    if (o instanceof PDFRef) {
      if (seen.has(o.objectNumber)) continue;
      seen.add(o.objectNumber);
      const v = ctx.lookup(o);
      if (v) stack.push(v);
    } else if (o instanceof PDFDict) for (const v of o.values()) stack.push(v);
    else if (o instanceof PDFArray) for (const v of o.asArray()) stack.push(v);
    else if (o instanceof PDFStream) stack.push(o.dict);
  }
  for (const [ref] of ctx.enumerateIndirectObjects()) if (!seen.has(ref.objectNumber)) ctx.delete(ref);
}

export async function buildPdf(P: WrappedPdfiumModule, sources: SourceFile[], refs: PageRef[], opts: BuildOptions = {}): Promise<BuildResult> {
  if (!refs.length) return fail('empty');
  const used = [...new Set(refs.map((r) => r.source))].sort((a, b) => a - b);
  for (const r of refs) {
    if (!sources[r.source] || !Number.isInteger(r.page) || r.page < 0 || !Number.isFinite(r.rotate ?? 0)) return fail('bad-reference', sources[r.source] ? r.source : undefined);
  }
  if (opts.maxTotalBytes && used.reduce((n, s) => n + sources[s].bytes.length, 0) > opts.maxTotalBytes) return fail('too-big');

  // PDFium looks first, source by source: it says what may not be changed, and how many pages there are.
  const pageCounts = new Map<number, number>();
  const signedSources = new Set<number>();
  for (const s of used) {
    const opened = openPdf(P, sources[s].bytes, sources[s].password ?? '');
    if ('refusal' in opened) return fail(opened.refusal, s);
    try {
      if (opened.locked) return fail('locked', s);
      if (opened.signed) {
        if (!opts.allowSigned) return fail('signed', s);
        signedSources.add(s);
      }
      pageCounts.set(s, opened.pages);
    } finally {
      opened.close();
    }
  }
  for (const r of refs) if (r.page >= pageCounts.get(r.source)!) return fail('bad-reference', r.source);

  try {
    const out = await PDFDocument.create({ updateMetadata: false });
    // The first copy of each page, by source and page, and a clone for every repeat.
    const copies = new Map<string, PDFPage>();
    const ownTurn = new Map<string, number>(); // each page's turn as the file had it, before any change
    const firstCopy = new Map<number, Map<number, PDFPage>>();
    const factsBySource = new Map<number, SourceFacts>();
    const fromSource = new Map<number, { title?: string; author?: string; subject?: string; keywords?: string }>();
    const formParts: { DR?: PDFObject; DA?: PDFObject; NeedAppearances?: PDFObject }[] = [];

    for (const s of used) {
      const want = [...new Set(refs.filter((r) => r.source === s).map((r) => r.page))].sort((a, b) => a - b);
      let src: PDFDocument;
      try {
        src = await PDFDocument.load(sources[s].bytes, { password: sources[s].password || undefined, updateMetadata: false });
      } catch {
        return fail('damaged', s);
      }
      if (src.getPageCount() !== pageCounts.get(s)) return fail('damaged', s);
      const facts = prepareSource(src, new Set(want), signedSources.has(s));
      factsBySource.set(s, facts);
      fromSource.set(s, { title: src.getTitle(), author: src.getAuthor(), subject: src.getSubject(), keywords: src.getKeywords() });
      const pages = await out.copyPages(src, want);
      const byIndex = new Map<number, PDFPage>();
      want.forEach((p, k) => {
        byIndex.set(p, pages[k]); copies.set(`${s}:${p}`, pages[k]);
        ownTurn.set(`${s}:${p}`, pages[k].getRotation().angle);
      });
      firstCopy.set(s, byIndex);
      const carrier = pages[0]?.node;
      if (carrier && (carrier.has(N('ScalirDR')) || carrier.has(N('ScalirDA')))) {
        formParts.push({ DR: carrier.get(N('ScalirDR')), DA: carrier.get(N('ScalirDA')), NeedAppearances: carrier.get(N('ScalirNeedAppearances')) });
        for (const k of ['ScalirDR', 'ScalirDA', 'ScalirNeedAppearances']) carrier.delete(N(k));
      }
      pointLinksAtNewPages(out, byIndex);
    }

    // The pages, in the order asked for, each turned as asked.
    const shown = new Set<string>();
    let repeatedWidgets = false;
    const placed: { ref: PageRef; page: PDFPage }[] = [];
    for (const r of refs) {
      const key = `${r.source}:${r.page}`;
      let page = copies.get(key)!;
      if (shown.has(key)) {
        // A page used twice: a second page object that shares the first one's contents and fonts.
        const leaf = page.node.clone();
        const annots = page.node.lookupMaybe(N('Annots'), PDFArray);
        const ref = out.context.register(leaf);
        page = PDFPage.of(leaf, ref, out);
        if (annots) {
          const own: PDFObject[] = [];
          for (const e of annots.asArray()) {
            const a = dictOf(out.context, e);
            if (!a) continue;
            if (nameOf(out.context, a.get(N('Subtype'))) === 'Widget') { repeatedWidgets = true; continue; }
            const c = a.clone(out.context);
            c.set(N('P'), ref);
            own.push(out.context.register(c));
          }
          leaf.set(N('Annots'), out.context.obj(own));
        }
      }
      shown.add(key);
      const wanted = turn(ownTurn.get(key)! + (r.rotate ?? 0));
      out.addPage(page);
      page.setRotation(degrees(wanted));
      placed.push({ ref: r, page });
    }

    // ---- Form fields: a list of every field that has a widget on a page of the new file ----
    const fieldRoots: PDFRef[] = [];
    const seenRoot = new Set<string>();
    const names = new Map<string, string>();
    let nameClash = false;
    for (const { page } of placed) {
      const annots = page.node.lookupMaybe(N('Annots'), PDFArray);
      if (!annots) continue;
      for (const e of annots.asArray()) {
        const a = dictOf(out.context, e);
        if (!a || nameOf(out.context, a.get(N('Subtype'))) !== 'Widget') continue;
        let top: PDFObject = e, node: PDFDict = a, name = '';
        for (let depth = 0; depth < 16; depth++) {
          const t = out.context.lookup(node.get(N('T')));
          if (t instanceof PDFString || t instanceof PDFHexString) name = `${t.decodeText()}${name ? '.' : ''}${name}`;
          const parent = node.get(N('Parent'));
          const pd = dictOf(out.context, parent);
          if (!pd) break;
          top = parent!; node = pd;
        }
        if (top instanceof PDFRef && !seenRoot.has(top.tag)) {
          seenRoot.add(top.tag);
          fieldRoots.push(top);
          if (name) { if (names.has(name)) nameClash = true; names.set(name, top.tag); }
        }
      }
    }
    if (fieldRoots.length) {
      const form = out.context.obj({ Fields: fieldRoots });
      let fontClash = false;
      const dr: Record<string, Map<string, PDFObject>> = {};
      for (const part of formParts) {
        const d = dictOf(out.context, part.DR);
        if (!d) continue;
        for (const [k, v] of d.entries()) {
          const sub = dictOf(out.context, v);
          if (!sub) continue;
          const into = (dr[k.decodeText()] ??= new Map());
          for (const [n, val] of sub.entries()) {
            const had = into.get(n.decodeText());
            if (had && had !== val) fontClash = true; else into.set(n.decodeText(), val);
          }
        }
      }
      if (Object.keys(dr).length) {
        const drDict = out.context.obj({});
        for (const [k, m] of Object.entries(dr)) drDict.set(N(k), out.context.obj(Object.fromEntries(m)));
        form.set(N('DR'), drDict);
      }
      const da = formParts.find((p) => p.DA)?.DA;
      if (da) form.set(N('DA'), da);
      if (formParts.some((p) => p.NeedAppearances)) form.set(N('NeedAppearances'), formParts.find((p) => p.NeedAppearances)!.NeedAppearances!);
      out.catalog.set(N('AcroForm'), form);
      if (fontClash) factsBySource.get(used[0])!.lost.add('Some form fields may use a different font when they are edited.');
    }

    // ---- Bookmarks: those whose page is in the new file, pointed at its new place ----
    interface Made { ref: PDFRef; dict: PDFDict; open: boolean; below: number }
    let outlineKept = 0;
    // Bookmarks showing when a list is open: each one, and the ones below it when it is open too.
    const showing = (list: Made[]) => list.reduce((n, m) => n + 1 + (m.open ? m.below : 0), 0);
    const chain = (list: Made[]) => list.forEach((m, i) => {
      if (i > 0) m.dict.set(N('Prev'), list[i - 1].ref);
      if (i < list.length - 1) m.dict.set(N('Next'), list[i + 1].ref);
    });
    const make = (items: OutlineItem[], s: number, parent: PDFRef): Made[] => {
      const list: Made[] = [];
      for (const it of items) {
        const ref = out.context.nextRef();
        const sub = make(it.children, s, ref);
        const target = it.page >= 0 ? firstCopy.get(s)?.get(it.page)?.ref : undefined;
        if (!target && !sub.length) continue;
        const dict = out.context.obj({ Title: it.title, Parent: parent });
        if (target) { dict.set(N('Dest'), out.context.obj([target, ...it.rest])); outlineKept++; }
        if (it.colour) dict.set(N('C'), it.colour);
        if (it.flags) dict.set(N('F'), it.flags);
        const below = showing(sub);
        if (sub.length) {
          dict.set(N('First'), sub[0].ref); dict.set(N('Last'), sub[sub.length - 1].ref);
          dict.set(N('Count'), PDFNumber.of(it.open ? below : -below));
        }
        out.context.assign(ref, dict);
        list.push({ ref, dict, open: it.open, below });
      }
      chain(list);
      return list;
    };
    const withOutline = used.filter((s) => factsBySource.get(s)!.outline.length);
    if (withOutline.length) {
      const rootRef = out.context.nextRef();
      let tops: Made[] = [];
      for (const s of withOutline) {
        const items = factsBySource.get(s)!.outline;
        if (withOutline.length === 1) { tops = make(items, s, rootRef); continue; }
        // Several files with bookmarks: each file's own, under a heading with the file's name.
        const headRef = out.context.nextRef();
        const list = make(items, s, headRef);
        if (!list.length) continue;
        const head = out.context.obj({ Title: PDFHexString.fromText(sources[s].name.replace(/\.pdf$/i, '')), Parent: rootRef });
        const firstPage = firstCopy.get(s)?.values().next().value;
        if (firstPage) head.set(N('Dest'), out.context.obj([firstPage.ref, 'Fit']));
        head.set(N('First'), list[0].ref); head.set(N('Last'), list[list.length - 1].ref);
        head.set(N('Count'), PDFNumber.of(showing(list)));
        out.context.assign(headRef, head);
        tops.push({ ref: headRef, dict: head, open: true, below: showing(list) });
      }
      chain(tops);
      if (tops.length) {
        out.context.assign(rootRef, out.context.obj({
          Type: 'Outlines', First: tops[0].ref, Last: tops[tops.length - 1].ref, Count: showing(tops),
        }));
        out.catalog.set(N('Outlines'), rootRef);
        out.catalog.set(N('PageMode'), N('UseOutlines'));
      }
    }

    // ---- Document details: a single file's title and author carry over; a merge has no one author ----
    const lost: string[] = [];
    const kept: string[] = [`${plural(refs.length, 'page')}, with text, fonts and pictures copied as they are, not redrawn.`];
    kept.push('Each page keeps its own size.');
    if (used.length === 1) {
      const d = fromSource.get(used[0])!;
      if (d.title) out.setTitle(d.title);
      if (d.author) out.setAuthor(d.author);
      if (d.subject) out.setSubject(d.subject);
      if (d.keywords) out.setKeywords([d.keywords]);
    } else if ([...fromSource.values()].some((d) => d.title || d.author || d.subject || d.keywords)) {
      lost.push('The title, author and other details of the separate files were not carried over.');
    }
    out.setProducer('Scalir');

    const sum = (f: (x: SourceFacts) => number) => used.reduce((n, s) => n + f(factsBySource.get(s)!), 0);
    const links = sum((f) => f.links), removedLinks = sum((f) => f.removedLinks), others = sum((f) => f.otherAnnots);
    const fields = fieldRoots.length, outlineTotal = sum((f) => f.outlineItems), signatures = sum((f) => f.signaturesRemoved);
    if (links) kept.push(`${plural(links, 'link')} kept, pointing at their pages in the new file.`);
    if (others) kept.push(`${plural(others, 'comment or markup', 'comments and markups')} kept.`);
    if (fields) kept.push(`${plural(fields, 'form field')} kept, and still fillable.`);
    if (outlineKept) kept.push(`${plural(outlineKept, 'bookmark')} kept.`);
    if (removedLinks) lost.push(`${plural(removedLinks, 'link')} to pages that are not in the new file ${removedLinks === 1 ? 'was' : 'were'} removed.`);
    if (outlineTotal && outlineKept < outlineTotal) {
      lost.push(outlineKept ? `${plural(outlineTotal - outlineKept, 'bookmark')} for pages that are not in the new file ${outlineTotal - outlineKept === 1 ? 'was' : 'were'} removed.`
        : 'Bookmarks were not kept, as their pages are not in the new file.');
    }
    if (signatures) lost.push('The digital signature was removed, as it cannot survive a change to the pages.');
    if (repeatedWidgets) lost.push('Form fields are not repeated on a page that is used more than once.');
    if (nameClash) lost.push('Form fields with the same name in different files will share one value.');
    if (sum((f) => (f.hadXfa ? 1 : 0))) lost.push('The dynamic form behaviour (XFA) was not kept; the fields are ordinary form fields.');
    for (const s of used) for (const l of factsBySource.get(s)!.lost) if (!lost.includes(l)) lost.push(l);

    dropUnreachable(out);
    if (opts.outputPassword) {
      out.encrypt({
        userPassword: opts.outputPassword, ownerPassword: opts.outputPassword, algorithm: 'AES-256',
        permissions: { printing: 'highResolution', modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true },
      });
    }
    return { status: 'ok', bytes: await savePacked(out), pages: refs.length, kept, lost };
  } catch (err) {
    console.error('Building a PDF failed', err);
    return fail('failed');
  }
}

/** Several files at once, one build per output, for splitting. Each is built from the sources afresh,
 *  so only one source is in memory at a time. */
export async function buildPdfs(
  P: WrappedPdfiumModule, sources: SourceFile[], outputs: { name: string; refs: PageRef[] }[], opts: BuildOptions = {},
  each?: (name: string, result: BuildResult, index: number) => void | Promise<void>,
): Promise<{ name: string; result: BuildResult }[]> {
  const done: { name: string; result: BuildResult }[] = [];
  for (const [i, o] of outputs.entries()) {
    const result = await buildPdf(P, sources, o.refs, opts);
    done.push({ name: o.name, result });
    if (each) await each(o.name, result, i);
  }
  return done;
}
