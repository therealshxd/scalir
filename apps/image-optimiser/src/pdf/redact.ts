// Redaction on the device. PDFium finds the words (with the box of each letter) and removes what is
// under each mark: the text from the page, and the pixels of any picture, which are zeroed rather
// than covered. Then pdf-lib cleans the places outside the page where the same words survive in
// real files (the title and other properties, XMP metadata, tags for screen readers, form values
// and their stored appearances, XFA form data, bookmarks, notes, attachments), drops anything no
// longer used, and saves the whole file again, so no earlier version keeps the words.
//
// Nothing here says the result is clean. `verifyRedactions` (verify.ts) does that, by reading the
// saved bytes from scratch.
import {
  PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFRef, PDFStream, PDFString,
  type PDFContext, type PDFObject,
} from '@cantoo/pdf-lib';
import { unzlibSync, zlibSync } from 'fflate';
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import { editRefusal, FULL_PERMISSIONS, openPdf, type PdfRefusal } from './guard';
import { heap } from './heap';
import { pageCodePoints } from './pdfiumText';
import { N, arrayOf, assignRoles, dictOf, dropUnreachable, isImage, pageDicts, stringText, streamBytes, type Place } from './scrub';
import { savePacked } from './writer';
import { cleanWords, maskWords, pageForms, wordsIn, wordsInBytes, wordsInStream } from './words';

/** A box on a page in PDF points, from the bottom left of the page: [left, bottom, right, top]. */
export type Rect = [number, number, number, number];

export interface WordMatch {
  /** Stable for one search: page, position and word. */
  id: string;
  word: string;
  /** Zero-based page. */
  page: number;
  /** One box for each line the match runs over. */
  rects: Rect[];
  before: string;
  match: string;
  after: string;
}

export interface FindOptions { matchCase?: boolean; wholeWords?: boolean; password?: string }

export type FindResult =
  | { ok: true; matches: WordMatch[]; pages: number; /** Pages that have no selectable text (scans), where words cannot be found. */ pagesWithoutText: number[] }
  | { ok: false; refusal: PdfRefusal };

const ws = /\s/u;
const isWordChar = (c: string) => /[\p{L}\p{N}_]/u.test(c);

/** Every place the words occur in the text of the pages, with boxes for each line of each match. */
export function findWords(P: WrappedPdfiumModule, bytes: Uint8Array, wordsIn_: string[], opts: FindOptions = {}): FindResult {
  const words = cleanWords(wordsIn_);
  const password = opts.password ?? '';
  const opened = openPdf(P, bytes, password);
  if ('refusal' in opened) return { ok: false, refusal: opened.refusal };
  try {
    // A file that is locked cannot be redacted, so it is refused here, before anyone marks it.
    const why = editRefusal(opened);
    if (why === 'locked') return { ok: false, refusal: 'locked' };
    const matches: WordMatch[] = [];
    const pagesWithoutText: number[] = [];
    const M = P.pdfium;
    const box = M.wasmExports.malloc(32);
    try {
      for (let i = 0; i < opened.pages; i++) {
        const page = P.FPDF_LoadPage(opened.doc, i);
        if (!page) continue;
        const tp = P.FPDFText_LoadPage(page);
        try {
          const cps = pageCodePoints(P, tp);
          if (!cps.some((c) => c > 32)) { pagesWithoutText.push(i); continue; }
          // The text as compared: lower case unless asked, runs of white space as one space.
          // `at[k]` is the character position in PDFium of each unit of `norm`.
          let norm = '';
          const at: number[] = [];
          let lastSpace = true;
          cps.forEach((c, idx) => {
            let ch = c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : ' ';
            if (ch === '\u00ad' || ch === '\u200b' || ch === '\ufeff') return;
            if (ws.test(ch) || c < 32) {
              if (lastSpace) return;
              lastSpace = true; norm += ' '; at.push(idx);
              return;
            }
            lastSpace = false;
            if (!opts.matchCase) ch = ch.toLowerCase();
            for (let u = 0; u < ch.length; u++) at.push(idx);
            norm += ch;
          });
          const show = (a: number, b: number) => {
            let s = '';
            for (let k = a; k <= b && k < cps.length; k++) s += cps[k] > 31 && cps[k] <= 0x10ffff ? String.fromCodePoint(cps[k]) : ' ';
            return s.replace(/\s+/g, ' ');
          };
          const forms = words.flatMap((word) => pageForms(word).map((f) => ({ word, f })));
          forms.forEach(({ word, f }) => {
            const needle = opts.matchCase ? f : f.toLowerCase();
            for (let from = norm.indexOf(needle); from !== -1; from = norm.indexOf(needle, from + 1)) {
              const to = from + needle.length - 1;
              if (opts.wholeWords && ((from > 0 && isWordChar(norm[from - 1])) || (to + 1 < norm.length && isWordChar(norm[to + 1])))) continue;
              const first = at[from], last = at[to];
              const count = last - first + 1;
              const n = P.FPDFText_CountRects(tp, first, count);
              const rects: Rect[] = [];
              for (let r = 0; r < n; r++) {
                if (!P.FPDFText_GetRect(tp, r, box, box + 8, box + 16, box + 24)) continue;
                const [l, t, rr, b] = new Float64Array(heap(P).buffer.slice(box, box + 32));
                if (rr > l && t > b) rects.push([l, b, rr, t]);
              }
              if (!rects.length) continue;
              matches.push({
                id: `${i}:${first}:${words.indexOf(word)}`, word, page: i, rects,
                before: show(Math.max(0, first - 30), first - 1), match: show(first, last), after: show(last + 1, last + 30),
              });
            }
          });
        } finally {
          P.FPDFText_ClosePage(tp);
          P.FPDF_ClosePage(page);
        }
      }
    } finally {
      M.wasmExports.free(box);
    }
    matches.sort((a, b) => a.page - b.page || b.rects[0][3] - a.rects[0][3] || a.rects[0][0] - b.rects[0][0]);
    return { ok: true, matches, pages: opened.pages, pagesWithoutText };
  } finally {
    opened.close();
  }
}

/** What is to be removed: boxes on one page. A word match supplies its own boxes. */
export interface Mark { page: number; rects: Rect[] }

export const markFromMatch = (m: WordMatch): Mark => ({ page: m.page, rects: m.rects });
export const markFromArea = (page: number, rect: Rect): Mark => ({ page, rects: [rect] });

export interface CleanAction {
  place: Place;
  /** Only the word was taken out, or the whole item (value, appearance, tag, attachment...) was dropped. */
  action: 'removed-word' | 'dropped-item';
  /** What it was, in words that do not repeat the redacted text. */
  where: string;
  count: number;
}

export type RedactRefusal = PdfRefusal | 'nothing-to-do' | 'failed';

export interface RedactOptions {
  /** The words the marks stand for: they are also taken out of every place outside the page. */
  words?: string[];
  password?: string;
  /** Needed for a signed file: redacting removes its signature. */
  removeSignatures?: boolean;
}

export type RedactResult =
  | {
    ok: true; bytes: Uint8Array; actions: CleanAction[];
    /** Text that was under the marks before it was removed, one string for each mark's page boxes. Not for display. */
    textUnderMarks: string[];
    pages: number; marksApplied: number; signaturesRemoved: number;
  }
  | { ok: false; refusal: RedactRefusal };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Takes the marked text and picture pixels out of the open document's pages. Returns the text removed. */
function applyMarks(P: WrappedPdfiumModule, doc: number, pages: number, marks: Mark[]): { applied: number; text: string[] } | null {
  const M = P.pdfium;
  const byPage = new Map<number, Rect[]>();
  for (const m of marks) {
    if (!Number.isInteger(m.page) || m.page < 0 || m.page >= pages) return null;
    byPage.set(m.page, [...(byPage.get(m.page) ?? []), ...m.rects]);
  }
  let applied = 0;
  const text: string[] = [];
  for (const [i, rects] of byPage) {
    const page = P.FPDF_LoadPage(doc, i);
    if (!page) return null;
    const tp = P.FPDFText_LoadPage(page);
    const q = M.wasmExports.malloc(32 * rects.length);
    try {
      rects.forEach(([l0, b0, r0, t0], k) => {
        const l = clamp(Math.min(l0, r0), -1e5, 1e5), r = clamp(Math.max(l0, r0), -1e5, 1e5);
        const b = clamp(Math.min(b0, t0), -1e5, 1e5), t = clamp(Math.max(b0, t0), -1e5, 1e5);
        [l, t, r, t, l, b, r, b].forEach((v, n) => M.setValue(q + k * 32 + n * 4, v, 'float'));
        const buf = M.wasmExports.malloc(2 * 2048);
        const got = P.FPDFText_GetBoundedText(tp, l, t, r, b, buf, 2048);
        if (got > 1) text.push(M.UTF16ToString(buf));
        M.wasmExports.free(buf);
      });
      if (!P.EPDFText_RedactInQuads(page, q, rects.length, true, true)) return null;
      if (!P.FPDFPage_GenerateContent(page)) return null;
      applied += rects.length;
    } finally {
      M.wasmExports.free(q);
      if (tp) P.FPDFText_ClosePage(tp);
      P.FPDF_ClosePage(page);
    }
  }
  return { applied, text };
}

function saveWithPdfium(P: WrappedPdfiumModule, doc: number): Uint8Array {
  const M = P.pdfium;
  const w = P.PDFiumExt_OpenFileWriter();
  try {
    P.PDFiumExt_SaveAsCopy(doc, w);
    const n = P.PDFiumExt_GetFileWriterSize(w);
    const p = M.wasmExports.malloc(Math.max(1, n));
    try {
      P.PDFiumExt_GetFileWriterData(w, p, n);
      return heap(P).slice(p, p + n);
    } finally {
      M.wasmExports.free(p);
    }
  } finally {
    P.PDFiumExt_CloseFileWriter(w);
  }
}

// ---- Cleaning the places outside the page ----

class Log {
  private rows = new Map<string, CleanAction>();
  add(place: Place, action: CleanAction['action'], where: string, count = 1) {
    const k = `${place}|${action}|${where}`;
    const r = this.rows.get(k);
    if (r) r.count += count;
    else this.rows.set(k, { place, action, where, count });
  }
  list() { return [...this.rows.values()]; }
}

const PLACE_NAME: Partial<Record<Place, string>> = {
  title: 'Title', properties: 'Document properties', xmp: 'Metadata (XMP)', tag: 'Tags for screen readers',
  'form-field': 'Form field', 'form-appearance': 'Form field appearance', xfa: 'Form data (XFA)', bookmark: 'Bookmark',
  annotation: 'Note', 'attachment-name': 'Attachment', 'attachment-content': 'Attachment', javascript: 'Script',
  'named-destination': 'Named destination', layer: 'Layer name', 'page-content': 'Page content', 'page-resources': 'Resources',
  thumbnail: 'Thumbnail', 'app-data': 'Private application data', other: 'Other part of the file',
};

/** Whether the decoded data of a stream, and the streams inside it, hold a word. */
function streamHas(ctx: PDFContext, o: PDFObject | undefined, words: string[], depth = 0): boolean {
  const v = o instanceof PDFRef ? ctx.lookup(o) : o;
  if (!v || depth > 8) return false;
  if (v instanceof PDFStream) {
    if (isImage(v)) return false;
    const data = streamBytes(v);
    if (data && wordsInStream(data, words, v.dict.get(N('Subtype')) === N('Form') || !v.dict.has(N('Subtype'))).length) return true;
    return dictHasStreamWith(ctx, v.dict, words, depth + 1, new Set());
  }
  if (v instanceof PDFDict) return dictHasStreamWith(ctx, v, words, depth + 1, new Set());
  if (v instanceof PDFArray) {
    for (let i = 0; i < v.size(); i++) if (streamHas(ctx, v.get(i), words, depth + 1)) return true;
  }
  return false;
}

/** Streams reached through a dictionary's entries (appearance states, resources, form XObjects). */
function dictHasStreamWith(ctx: PDFContext, d: PDFDict, words: string[], depth: number, seen: Set<PDFDict>): boolean {
  if (seen.has(d) || depth > 8) return false;
  seen.add(d);
  for (const [k, v] of d.entries()) {
    const key = k.decodeText();
    if (key === 'Parent' || key === 'P' || key === 'Popup' || key === 'IRT') continue;
    const r = v instanceof PDFRef ? ctx.lookup(v) : v;
    if (r instanceof PDFStream) { if (streamHas(ctx, r, words, depth + 1)) return true; }
    else if (r instanceof PDFDict && dictHasStreamWith(ctx, r, words, depth + 1, seen)) return true;
    else if (r instanceof PDFArray) for (let i = 0; i < r.size(); i++) if (streamHas(ctx, r.get(i), words, depth + 1)) return true;
  }
  return false;
}

/** Whether any string directly in the dictionary (not followed through streams) holds a word. */
function stringsHave(ctx: PDFContext, o: PDFObject | undefined, words: string[], depth = 0): boolean {
  const v = o instanceof PDFRef ? ctx.lookup(o) : o;
  if (!v || depth > 8) return false;
  const text = stringText(v);
  if (text !== undefined) return wordsIn(text, words).length > 0;
  if (v instanceof PDFStream) {
    const data = isImage(v) ? null : streamBytes(v);
    return !!data && wordsInBytes(data, words).length > 0;
  }
  if (v instanceof PDFDict) { for (const [, x] of v.entries()) if (stringsHave(ctx, x, words, depth + 1)) return true; return false; }
  if (v instanceof PDFArray) { for (let i = 0; i < v.size(); i++) if (stringsHave(ctx, v.get(i), words, depth + 1)) return true; }
  return false;
}

const hasKey = (d: PDFDict, k: string) => d.has(N(k));

/** The end of a PDF string that starts at `i` of the text, and the bytes in it. */
function readString(s: string, i: number): { end: number; bytes: number[] } | null {
  const buf: number[] = [];
  if (s[i] === '(') {
    let depth = 1, j = i + 1;
    while (j < s.length && depth > 0) {
      const d = s[j];
      if (d === '\\') {
        const e = s[j + 1];
        if (e >= '0' && e <= '7') {
          let oct = e, k = j + 2;
          while (k < j + 4 && s[k] >= '0' && s[k] <= '7') oct += s[k++];
          buf.push(parseInt(oct, 8) & 255); j = k; continue;
        }
        const map: Record<string, number> = { n: 10, r: 13, t: 9, b: 8, f: 12 };
        if (e === '\n') { j += 2; continue; }
        buf.push(e in map ? map[e] : (e ?? '\0').charCodeAt(0)); j += 2; continue;
      }
      if (d === '(') depth++;
      else if (d === ')') { depth--; if (depth === 0) break; }
      buf.push(d.charCodeAt(0)); j++;
    }
    return depth === 0 ? { end: j + 1, bytes: buf } : null;
  }
  if (s[i] === '<' && s[i + 1] !== '<') {
    const end = s.indexOf('>', i);
    if (end < 0) return null;
    const hex = s.slice(i + 1, end).replace(/\s+/g, '');
    for (let k = 0; k < hex.length; k += 2) buf.push(parseInt(hex.slice(k, k + 2).padEnd(2, '0'), 16) & 255);
    return { end: end + 1, bytes: buf };
  }
  return null;
}

const decodeBytes = (b: number[]): string => {
  if (b.length >= 2 && b[0] === 0xfe && b[1] === 0xff) {
    let s = '';
    for (let k = 2; k + 1 < b.length; k += 2) s += String.fromCharCode((b[k] << 8) | b[k + 1]);
    return s;
  }
  return String.fromCharCode(...b);
};

/**
 * The page's own content can carry the words in the property lists of marked content
 * (/ActualText, /Alt, /E on a BDC). Those keys are taken out where they hold a word. Returns the
 * rewritten bytes, or null when there was nothing to change.
 */
function stripMarkedContentText(data: Uint8Array, words: string[]): { bytes: Uint8Array; removed: number } | null {
  let s = '';
  for (let i = 0; i < data.length; i++) s += String.fromCharCode(data[i]);
  if (!/\/(ActualText|Alt|E)\s*[(<]/.test(s)) return null;
  let out = '', last = 0, removed = 0;
  const re = /\/(ActualText|Alt|E)\s*(?=[(<])/g;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    const str = readString(s, m.index + m[0].length);
    if (!str) continue;
    const text = decodeBytes(str.bytes);
    const asLatin = String.fromCharCode(...str.bytes);
    if (wordsIn(text, words).length || wordsIn(asLatin, words).length) {
      out += s.slice(last, m.index);
      last = str.end;
      re.lastIndex = str.end;
      removed++;
    }
  }
  if (!removed) return null;
  out += s.slice(last);
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
  return { bytes, removed };
}

function cleanStructure(ctx: PDFContext, words: string[]): CleanAction[] {
  const log = new Log();
  const roles = assignRoles(ctx);
  const root = dictOf(ctx, ctx.trailerInfo.Root);
  const pages = pageDicts(ctx);
  const nameOf = (p: Place) => PLACE_NAME[p] ?? p;

  // 1. Attachments in the names tree: an attachment whose name, description or contents hold a
  //    word is dropped whole.
  const names = dictOf(ctx, root?.get(N('Names')));
  const dropFromTree = (node: PDFObject | undefined, depth = 0): void => {
    const d = dictOf(ctx, node);
    if (!d || depth > 16) return;
    const kids = arrayOf(ctx, d.get(N('Kids')));
    if (kids) for (let i = 0; i < kids.size(); i++) dropFromTree(kids.get(i), depth + 1);
    const arr = arrayOf(ctx, d.get(N('Names')));
    if (!arr) return;
    for (let i = arr.size() - 2; i >= 0; i -= 2) {
      if (stringsHave(ctx, arr.get(i), words) || stringsHave(ctx, arr.get(i + 1), words) || streamHas(ctx, dictOf(ctx, arr.get(i + 1))?.get(N('EF')), words)) {
        arr.remove(i + 1); arr.remove(i);
        log.add('attachment-name', 'dropped-item', 'Attachment', 1);
      }
    }
  };
  if (names) dropFromTree(names.get(N('EmbeddedFiles')));
  // The same files are listed again as associated files (/AF), which keeps them reachable.
  const specHas = (spec: PDFObject | undefined) =>
    stringsHave(ctx, spec, words) || streamHas(ctx, dictOf(ctx, spec)?.get(N('EF')), words);
  const dropAssociated = (owner: PDFDict | undefined) => {
    const af = arrayOf(ctx, owner?.get(N('AF')));
    if (!owner || !af) return;
    for (let i = af.size() - 1; i >= 0; i--) {
      if (specHas(af.get(i))) { af.remove(i); log.add('attachment-name', 'dropped-item', 'Attachment', 1); }
    }
  };
  dropAssociated(root);
  for (const { dict } of pages) dropAssociated(dict);

  // 2. Notes (annotations): one whose stored appearance holds a word cannot be edited, so it goes
  //    whole, and so does a file attachment note whose file does. Words in its other strings are
  //    taken out below.
  for (const { dict } of pages) {
    const annots = arrayOf(ctx, dict.get(N('Annots')));
    if (!annots) continue;
    for (let i = annots.size() - 1; i >= 0; i--) {
      const a = dictOf(ctx, annots.get(i));
      if (!a) continue;
      const sub = a.get(N('Subtype'));
      if (sub === N('Widget')) continue;
      const apHit = streamHas(ctx, a.get(N('AP')), words);
      const fileHit = sub === N('FileAttachment') && (stringsHave(ctx, a.get(N('FS')), words) || streamHas(ctx, dictOf(ctx, a.get(N('FS')))?.get(N('EF')), words));
      if (apHit || fileHit) {
        annots.remove(i);
        log.add(fileHit ? 'attachment-name' : 'annotation', 'dropped-item', fileHit ? 'Attachment' : 'Note', 1);
      }
    }
  }

  // 3. Form fields: a value that holds a word is cleared, with the stored appearance of every
  //    widget of that field; an appearance that holds one on its own is dropped so the reader
  //    draws the field again from its value.
  const form = dictOf(ctx, root?.get(N('AcroForm')));
  const seenField = new Set<PDFDict>();
  let redraw = false;
  const walkField = (node: PDFObject | undefined, inherited: boolean, depth = 0): void => {
    const f = dictOf(ctx, node);
    if (!f || seenField.has(f) || depth > 32) return;
    seenField.add(f);
    const valueHit = ['V', 'DV', 'Opt', 'RV'].some((k) => stringsHave(ctx, f.get(N(k)), words));
    if (valueHit) {
      for (const k of ['V', 'DV', 'Opt', 'RV', 'I']) f.delete(N(k));
      log.add('form-field', 'dropped-item', 'Form field value', 1);
    }
    const here = inherited || valueHit;
    const isWidget = f.get(N('Subtype')) === N('Widget') || hasKey(f, 'Rect');
    if (isWidget && hasKey(f, 'AP')) {
      if (here || streamHas(ctx, f.get(N('AP')), words)) {
        f.delete(N('AP'));
        log.add('form-appearance', 'dropped-item', 'Form field appearance', 1);
        if (!here) redraw = true;
      }
    }
    const kids = arrayOf(ctx, f.get(N('Kids')));
    if (kids) for (let i = 0; i < kids.size(); i++) walkField(kids.get(i), here, depth + 1);
  };
  if (form) {
    const fields = arrayOf(ctx, form.get(N('Fields')));
    if (fields) for (let i = 0; i < fields.size(); i++) walkField(fields.get(i), false);
  }
  for (const { dict } of pages) {
    const annots = arrayOf(ctx, dict.get(N('Annots')));
    if (!annots) continue;
    for (let i = 0; i < annots.size(); i++) {
      const a = dictOf(ctx, annots.get(i));
      if (a && a.get(N('Subtype')) === N('Widget')) walkField(annots.get(i), false);
    }
  }
  if (form && redraw) form.set(N('NeedAppearances'), ctx.obj(true));

  // 4. Keys that hold a whole item: tags' alternative text, XMP metadata, XFA form data.
  // 5. Every other string, name and key that holds a word: the word is taken out.
  for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
    const info = roles.get(ref.objectNumber) ?? { role: 'other' as const };
    const dicts: PDFDict[] = [];
    const collect = (o: PDFObject, depth: number) => {
      if (depth > 24) return;
      const d = o instanceof PDFStream ? o.dict : o instanceof PDFDict ? o : undefined;
      if (d) { dicts.push(d); for (const [, v] of d.entries()) if (!(v instanceof PDFRef)) collect(v, depth + 1); }
      else if (o instanceof PDFArray) for (let i = 0; i < o.size(); i++) { const v = o.get(i); if (!(v instanceof PDFRef)) collect(v, depth + 1); }
    };
    collect(obj, 0);
    const place = (key?: string): Place => {
      switch (info.role) {
        case 'properties': return key === 'Title' ? 'title' : 'properties';
        case 'page': case 'page-content': case 'page-resources': return 'other';
        case 'form-field': return 'form-field';
        case 'attachment': case 'attachment-content': return 'attachment-name';
        case 'unused': return 'other';
        default: return info.role as Place;
      }
    };
    for (const d of dicts) {
      for (const [k, v] of [...d.entries()]) {
        const key = k.decodeText();
        const target = v instanceof PDFRef ? ctx.lookup(v) : v;
        if ((key === 'Alt' || key === 'ActualText' || key === 'E') && stringText(target) !== undefined && wordsIn(stringText(target)!, words).length) {
          d.delete(k); log.add('tag', 'dropped-item', 'Tag text for screen readers', 1);
          continue;
        }
        if (key === 'Metadata' && target instanceof PDFStream && streamHas(ctx, target, words)) {
          d.delete(k); log.add('xmp', 'dropped-item', 'Metadata (XMP)', 1);
          continue;
        }
        if (key === 'XFA' && streamHas(ctx, target, words)) {
          d.delete(k); log.add('xfa', 'dropped-item', 'Form data (XFA)', 1);
          continue;
        }
        if (wordsIn(key, words).length) {
          d.delete(k); log.add(place(key), 'dropped-item', `${nameOf(place(key))} entry`, 1);
          continue;
        }
        if (v instanceof PDFRef) continue;
        const text = stringText(v);
        if (text !== undefined) {
          const found = wordsIn(text, words);
          const raw = v instanceof PDFString || v instanceof PDFHexString ? String.fromCharCode(...v.asBytes()) : '';
          if (found.length || wordsIn(raw, words).length) {
            d.set(k, PDFHexString.fromText(maskWords(found.length ? text : raw, words)));
            log.add(place(key), 'removed-word', nameOf(place(key)), 1);
          }
        } else if (v instanceof PDFName && wordsIn(v.decodeText(), words).length) {
          d.set(k, N('Removed'));
          log.add(place(key), 'removed-word', nameOf(place(key)), 1);
        } else if (v instanceof PDFArray) {
          for (let i = 0; i < v.size(); i++) {
            const item = v.get(i);
            const t = stringText(item);
            if (t !== undefined && wordsIn(t, words).length) {
              v.set(i, PDFHexString.fromText(maskWords(t, words)));
              log.add(place(key), 'removed-word', nameOf(place(key)), 1);
            }
          }
        }
      }
    }
    // A string that is an object of its own.
    const text = stringText(obj);
    if (text !== undefined && wordsIn(text, words).length) {
      ctx.assign(ref, PDFHexString.fromText(maskWords(text, words)));
      log.add(place(), 'removed-word', nameOf(place()), 1);
    }
    // Marked content in page content and forms.
    if (obj instanceof PDFRawStream && !isImage(obj) && (info.role === 'page-content' || obj.dict.get(N('Subtype')) === N('Form'))) {
      const data = streamBytes(obj);
      if (data && wordsInBytes(data, words).length) {
        const cut = stripMarkedContentText(data, words);
        if (cut) {
          const dict = obj.dict.clone(ctx);
          dict.set(N('Filter'), N('FlateDecode'));
          dict.delete(N('DecodeParms'));
          const z = zlibSync(cut.bytes, { level: 6 });
          dict.set(N('Length'), ctx.obj(z.length));
          ctx.assign(ref, PDFRawStream.of(dict, z));
          log.add('tag', 'dropped-item', 'Tag text in page content', cut.removed);
        }
      }
    }
  }
  return log.list();
}

/** Removes digital signatures: the signature fields and the document's permission signature. */
function removeSignatures(ctx: PDFContext): number {
  const root = dictOf(ctx, ctx.trailerInfo.Root);
  if (!root) return 0;
  let n = 0;
  const isSig = (d: PDFDict) => d.get(N('FT')) === N('Sig') || (dictOf(ctx, d.get(N('V')))?.get(N('Type')) === N('Sig'));
  for (const { dict } of pageDicts(ctx)) {
    const annots = arrayOf(ctx, dict.get(N('Annots')));
    if (!annots) continue;
    for (let i = annots.size() - 1; i >= 0; i--) {
      const a = dictOf(ctx, annots.get(i));
      if (a && a.get(N('Subtype')) === N('Widget') && isSig(a)) { annots.remove(i); n++; }
    }
  }
  const form = dictOf(ctx, root.get(N('AcroForm')));
  const fields = arrayOf(ctx, form?.get(N('Fields')));
  if (fields) for (let i = fields.size() - 1; i >= 0; i--) {
    const f = dictOf(ctx, fields.get(i));
    if (f && isSig(f)) { fields.remove(i); n++; }
  }
  form?.delete(N('SigFlags'));
  root.delete(N('Perms'));
  return n;
}


// ---- Keeping photographs small ----

/** What applyRedactions needs from the worker's engine to keep a redacted photo a JPEG. */
export interface RedactDeps {
  encodeJpeg(image: { data: Uint8ClampedArray; width: number; height: number }, quality: number, grey: boolean): Promise<Uint8Array>;
}

/** JPEG quality for a photo that PDFium wrote back as lossless pixels. */
const PHOTO_QUALITY = 90;

const nameOf = (o: PDFObject | undefined): string | undefined => (o instanceof PDFName ? o.decodeText() : undefined);
const numOf = (ctx: PDFContext, o: PDFObject | undefined): number | undefined => {
  const v = o instanceof PDFRef ? ctx.lookup(o) : o;
  return v && 'asNumber' in v ? (v as { asNumber(): number }).asNumber() : undefined;
};
/** The one filter of a picture stream, or undefined when it has none or a chain of them. */
function soleFilter(ctx: PDFContext, d: PDFDict): string | undefined {
  const f = d.get(N('Filter'));
  const v = f instanceof PDFRef ? ctx.lookup(f) : f;
  if (v instanceof PDFArray) return v.size() === 1 ? nameOf(v.get(0)) : undefined;
  return nameOf(v);
}

/** The sizes of the pictures that are JPEGs, and of those that are not. A size that is only ever a JPEG is safe to guess about. */
function jpegSizes(ctx: PDFContext): Set<string> {
  const dct = new Set<string>(), other = new Set<string>();
  for (const [, o] of ctx.enumerateIndirectObjects()) {
    if (!(o instanceof PDFStream) || !isImage(o)) continue;
    const key = `${numOf(ctx, o.dict.get(N('Width')))}x${numOf(ctx, o.dict.get(N('Height')))}`;
    (soleFilter(ctx, o.dict) === 'DCTDecode' ? dct : other).add(key);
  }
  for (const k of other) dct.delete(k);
  return dct;
}

/**
 * PDFium writes a picture it has edited as lossless pixels, so a 0.8 MB photograph becomes 6 MB.
 * Each such picture whose size was a JPEG's before is encoded as a JPEG again, at its own size.
 * The pixels under a mark are pure black by now, so this cannot bring anything back.
 */
async function reencodePhotos(ctx: PDFContext, sizes: Set<string>, deps: RedactDeps): Promise<number> {
  let done = 0;
  for (const [ref, o] of ctx.enumerateIndirectObjects()) {
    if (!(o instanceof PDFRawStream) || !isImage(o)) continue;
    const d = o.dict;
    const w = numOf(ctx, d.get(N('Width'))), h = numOf(ctx, d.get(N('Height')));
    if (!w || !h || !sizes.has(`${w}x${h}`)) continue;
    if (soleFilter(ctx, d) !== 'FlateDecode' || d.has(N('DecodeParms')) || d.has(N('Decode')) || d.has(N('Mask')) || d.has(N('ImageMask'))) continue;
    if (numOf(ctx, d.get(N('BitsPerComponent'))) !== 8) continue;
    const cs = nameOf(d.get(N('ColorSpace')));
    const comps = cs === 'DeviceRGB' ? 3 : cs === 'DeviceGray' ? 1 : 0;
    if (!comps || w * h > 100_000_000) continue;
    try {
      const raw = unzlibSync(o.contents);
      if (raw.length !== w * h * comps) continue;
      const rgba = new Uint8ClampedArray(w * h * 4);
      for (let i = 0, n = w * h; i < n; i++) {
        const g = comps === 1 ? raw[i] : 0;
        rgba[i * 4] = comps === 1 ? g : raw[i * 3];
        rgba[i * 4 + 1] = comps === 1 ? g : raw[i * 3 + 1];
        rgba[i * 4 + 2] = comps === 1 ? g : raw[i * 3 + 2];
        rgba[i * 4 + 3] = 255;
      }
      const jpeg = await deps.encodeJpeg({ data: rgba, width: w, height: h }, PHOTO_QUALITY, comps === 1);
      if (jpeg.length >= o.contents.length) continue;
      const dict = d.clone(ctx);
      dict.set(N('Filter'), N('DCTDecode'));
      dict.set(N('Length'), ctx.obj(jpeg.length));
      ctx.assign(ref, PDFRawStream.of(dict, jpeg));
      done++;
    } catch { /* the picture stays lossless: larger, never wrong */ }
  }
  return done;
}

/** Marks to take out, then the clean-up and the full rewrite. */
export async function applyRedactions(
  P: WrappedPdfiumModule, bytes: Uint8Array, marks: Mark[], opts: RedactOptions = {}, deps?: RedactDeps,
): Promise<RedactResult> {
  const password = opts.password ?? '';
  const words = cleanWords(opts.words ?? []);
  const opened = openPdf(P, bytes, password);
  if ('refusal' in opened) return { ok: false, refusal: opened.refusal };
  let staged: Uint8Array;
  let applied = 0;
  let text: string[] = [];
  let encrypted = false;
  try {
    const why = editRefusal(opened);
    if (why === 'locked') return { ok: false, refusal: 'locked' };
    if (why === 'signed' && !opts.removeSignatures) return { ok: false, refusal: 'signed' };
    if (!marks.length && !words.length) return { ok: false, refusal: 'nothing-to-do' };
    encrypted = opened.encrypted;
    const done = applyMarks(P, opened.doc, opened.pages, marks);
    if (!done) return { ok: false, refusal: 'failed' };
    applied = done.applied;
    text = done.text;
    staged = saveWithPdfium(P, opened.doc);
  } finally {
    opened.close();
  }

  // Which pictures were JPEGs, read from the original: PDFium rewrites them all as lossless pixels.
  let photoSizes = new Set<string>();
  if (deps && applied) {
    try {
      const orig = await PDFDocument.load(bytes, { password: encrypted ? password : undefined, updateMetadata: false, preserveXFA: true, ignoreEncryption: false });
      photoSizes = jpegSizes(orig.context);
    } catch { /* no re-encode: the file is larger, not wrong */ }
  }

  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(staged, { password: encrypted ? password : undefined, updateMetadata: false, preserveXFA: true });
  } catch {
    return { ok: false, refusal: 'failed' };
  }
  const ctx = pdf.context;
  const signaturesRemoved = opts.removeSignatures ? removeSignatures(ctx) : 0;
  const actions = words.length ? cleanStructure(ctx, words) : [];
  dropUnreachable(ctx);
  if (deps && photoSizes.size) await reencodePhotos(ctx, photoSizes, deps);
  if (encrypted) {
    pdf.encrypt({ userPassword: password, ownerPassword: password, algorithm: 'AES-256', permissions: FULL_PERMISSIONS });
  }
  const out = await savePacked(pdf);
  return { ok: true, bytes: out, actions, textUnderMarks: text, pages: pdf.getPageCount(), marksApplied: applied, signaturesRemoved };
}

// ---- The fallback: every page becomes a picture ----

export interface PicturesOptions extends RedactOptions {
  /** Resolution of the pictures, 72 to 300. */
  dpi?: number;
  /** JPEG quality, 1 to 100. */
  quality?: number;
}

export type PicturesResult =
  | { ok: true; bytes: Uint8Array; pages: number; dpi: number; /** True for every file: the text of the pages cannot be selected or searched. */ textLost: true }
  | { ok: false; refusal: RedactRefusal };

const FPDF_ANNOT = 0x01;
const MAX_PIXELS = 36_000_000;

/**
 * The marks are applied and the places outside the page cleaned as usual, then each page is drawn
 * and the file is rebuilt from the pictures alone: no text, fonts, tags, forms, bookmarks or
 * attachments are carried across, so none can keep a word. The cost is a larger file whose text
 * cannot be selected or searched.
 */
export async function redactToPictures(
  P: WrappedPdfiumModule, bytes: Uint8Array, marks: Mark[], opts: PicturesOptions,
  deps: { encodeJpeg(image: { data: Uint8ClampedArray; width: number; height: number }, quality: number, grey: boolean): Promise<Uint8Array> },
): Promise<PicturesResult> {
  const staged = await applyRedactions(P, bytes, marks, { ...opts, words: opts.words ?? [] });
  if (!staged.ok) return staged;
  const password = opts.password ?? '';
  const dpi = clamp(Math.round(opts.dpi ?? 150), 72, 300);
  const quality = clamp(Math.round(opts.quality ?? 85), 1, 100);
  const opened = openPdf(P, staged.bytes, password);
  if ('refusal' in opened) return { ok: false, refusal: opened.refusal };
  const M = P.pdfium;
  const out = await PDFDocument.create({ updateMetadata: false });
  try {
    for (let i = 0; i < opened.pages; i++) {
      const page = P.FPDF_LoadPage(opened.doc, i);
      if (!page) return { ok: false, refusal: 'failed' };
      let bm = 0;
      try {
        const pw = P.FPDF_GetPageWidthF(page), ph = P.FPDF_GetPageHeightF(page);
        let scale = dpi / 72;
        if (pw * scale * ph * scale > MAX_PIXELS) scale = Math.sqrt(MAX_PIXELS / (pw * ph));
        const w = Math.max(1, Math.round(pw * scale)), h = Math.max(1, Math.round(ph * scale));
        bm = P.FPDFBitmap_CreateEx(w, h, 4, 0, 0);
        if (!bm) return { ok: false, refusal: 'failed' };
        P.FPDFBitmap_FillRect(bm, 0, 0, w, h, 0xffffffff);
        P.FPDF_RenderPageBitmap(bm, page, 0, 0, w, h, 0, FPDF_ANNOT);
        const stride = P.FPDFBitmap_GetStride(bm), at = P.FPDFBitmap_GetBuffer(bm);
        const src = heap(P).subarray(at, at + stride * h);
        const rgba = new Uint8ClampedArray(w * h * 4);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const s = y * stride + x * 4, o = (y * w + x) * 4;
          rgba[o] = src[s + 2]; rgba[o + 1] = src[s + 1]; rgba[o + 2] = src[s]; rgba[o + 3] = 255;
        }
        const jpeg = await deps.encodeJpeg({ data: rgba, width: w, height: h }, quality, false);
        const img = await out.embedJpg(jpeg);
        out.addPage([pw, ph]).drawImage(img, { x: 0, y: 0, width: pw, height: ph });
      } finally {
        if (bm) P.FPDFBitmap_Destroy(bm);
        P.FPDF_ClosePage(page);
      }
    }
  } finally {
    opened.close();
  }
  if (staged.pages && opts.password) {
    out.encrypt({ userPassword: password, ownerPassword: password, algorithm: 'AES-256', permissions: FULL_PERMISSIONS });
  }
  // The pictures are only written into the file when pdf-lib is asked to, and the packed writer does not ask.
  await out.flush();
  return { ok: true, bytes: await savePacked(out), pages: out.getPageCount(), dpi, textLost: true };
}
