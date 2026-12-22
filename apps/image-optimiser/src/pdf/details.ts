// Hidden details: what a PDF carries besides its pages, shown item by item, and removal of the items
// the person chooses. After removal the saved copy is scanned again, from its bytes, so the screen
// can show the result rather than say it.
//
// Removing edit history means a full rewrite (never an incremental save), and everything that
// becomes unused by a removal is dropped from the file, so a removed attachment's bytes are not
// left behind.
import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFRef, PDFStream, PDFString, type PDFContext, type PDFObject } from '@cantoo/pdf-lib';
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import { editRefusal, FULL_PERMISSIONS, openPdf, REFUSAL_MESSAGES, type PdfRefusal } from './guard';
import { dropRefs, isHiddenOc, removeHiddenLayerContent } from './layers';
import { N, arrayOf, dictOf, dropStructural, isImage, isStructural, pageDicts, reachable, streamBytes, stringText } from './scrub';
import { savePacked } from './writer';

export type DetailGroup =
  | 'author' | 'title' | 'history' | 'attachments' | 'scripts' | 'comments' | 'forms' | 'layers' | 'thumbnails' | 'app-data';

/** The groups in the order the screen lists them. */
export const DETAIL_GROUPS: DetailGroup[] = ['author', 'history', 'attachments', 'scripts', 'comments', 'forms', 'layers', 'thumbnails', 'app-data', 'title'];

export interface DetailItem {
  /** Stable between a scan and a scan of the saved copy, so the two can be compared. */
  id: string;
  group: DetailGroup;
  label: string;
  /** What is stored, in full for short values. */
  value?: string;
  /** Bytes, for attachments and other whole parts. */
  size?: number;
  /** Zero-based page, when the item belongs to one. */
  page?: number;
}

export interface DetailScan {
  ok: true;
  items: DetailItem[];
  counts: Record<DetailGroup, number>;
  pages: number;
  /** How many saved versions the file holds (1 for a file saved once). */
  versions: number;
  sha256: string;
}

export type DetailsRefusal = PdfRefusal | 'nothing-chosen' | 'failed';
export const DETAILS_MESSAGES: Record<DetailsRefusal, string> = {
  ...REFUSAL_MESSAGES,
  'nothing-chosen': 'Nothing was chosen to remove.',
  failed: 'Scalir could not rewrite this PDF. It is as it was.',
};

export interface DetailsOptions { password?: string }

interface Entry { item: DetailItem; remove(): void }
interface Collected { entries: Entry[]; versions: number; finish(): { layersComplete: boolean }; unused: Set<number> }

const SCRIPT_ACTIONS = new Set(['JavaScript', 'Launch', 'ImportData', 'SubmitForm', 'Rendition']);
const NOT_COMMENTS = new Set(['Link', 'Widget', 'Popup', 'FileAttachment', 'Screen', 'Movie', 'Sound', 'RichMedia', '3D', 'PrinterMark', 'TrapNet', 'Watermark']);
const INFO_LABELS: Record<string, string> = {
  Title: 'Title', Author: 'Author', Subject: 'Subject', Keywords: 'Keywords', Creator: 'Made with', Producer: 'Converted by',
  CreationDate: 'Created', ModDate: 'Last changed', Trapped: 'Trapping',
};
const short = (s: string, n = 400) => (s.length > n ? `${s.slice(0, n)}\u2026` : s);
const num = (o: PDFObject | undefined) => (o && 'asNumber' in o ? (o as unknown as { asNumber(): number }).asNumber() : undefined);

/** A PDF date, `D:20260101120000+01'00'`, as "2026-01-01 12:00"; other text is shown as stored. */
function niceDate(s: string): string {
  const m = /^D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?/.exec(s);
  if (!m) return s;
  const [, y, mo = '01', d = '01', h, mi] = m;
  return `${y}-${mo}-${d}${h ? ` ${h}:${mi ?? '00'}` : ''}`;
}

function xmpFacts(xml: string): { facts: string[]; history: number } {
  const pick = (re: RegExp) => [...xml.matchAll(re)].map((m) => m[1].trim()).filter(Boolean);
  const facts: string[] = [];
  const add = (label: string, vals: string[]) => { if (vals.length) facts.push(`${label}: ${vals.join(', ')}`); };
  add('Creator', pick(/<dc:creator>[\s\S]*?<\/dc:creator>/g).flatMap((b) => [...b.matchAll(/<rdf:li[^>]*>([^<]*)</g)].map((m) => m[1].trim())));
  add('Tool', pick(/<xmp:CreatorTool>([^<]*)</g));
  add('Producer', pick(/<pdf:Producer>([^<]*)</g));
  add('Created', pick(/<xmp:CreateDate>([^<]*)</g));
  add('Changed', pick(/<xmp:ModifyDate>([^<]*)</g));
  const history = (xml.match(/<stEvt:action>/g) ?? []).length || (xml.match(/stEvt:action=/g) ?? []).length;
  return { facts, history };
}

const utf8 = (b: Uint8Array) => new TextDecoder().decode(b);

/** How many times the file was saved: each save adds a section that ends in startxref. */
export function countVersions(bytes: Uint8Array): number {
  let n = 0;
  const key = new TextEncoder().encode('startxref');
  for (let i = bytes.indexOf(key[0]); i !== -1; i = bytes.indexOf(key[0], i + 1)) {
    if (key.every((k, j) => bytes[i + j] === k)) n++;
  }
  // A linearised file has a second, first-page section that is not an earlier version.
  const head = utf8(bytes.subarray(0, Math.min(bytes.length, 1024)));
  if (/\/Linearized\b/.test(head) && n > 1) n--;
  return Math.max(1, n);
}

function collect(ctx: PDFContext, raw: Uint8Array): Collected {
  const entries: Entry[] = [];
  const root = dictOf(ctx, ctx.trailerInfo.Root);
  const pages = pageDicts(ctx);
  const reach = reachable(ctx);
  const unusedRefs = ctx.enumerateIndirectObjects().filter(([r, o]) => !reach.has(r.objectNumber) && !isStructural(o));
  const unused = new Set(unusedRefs.map(([r]) => r.objectNumber));
  const push = (item: DetailItem, remove: () => void = () => {}) => entries.push({ item, remove });

  // ---- Who made it, and the title ----
  const info = dictOf(ctx, ctx.trailerInfo.Info);
  if (info) {
    for (const [k, v] of info.entries()) {
      const key = k.decodeText();
      const o = v instanceof PDFRef ? ctx.lookup(v) : v;
      const text = stringText(o) ?? (o instanceof PDFName ? o.decodeText() : undefined);
      if (!text || !text.trim()) continue;
      const isDate = key === 'CreationDate' || key === 'ModDate';
      push({
        id: `info:${key}`, group: key === 'Title' ? 'title' : 'author', label: INFO_LABELS[key] ?? `Custom field "${key}"`,
        value: short(isDate ? niceDate(text) : text),
      }, () => { info.delete(k); });
    }
  }
  const meta = root?.get(N('Metadata'));
  const metaStream = meta instanceof PDFRef ? ctx.lookup(meta) : meta;
  let xmpHistory = 0;
  if (root && metaStream instanceof PDFStream) {
    const bytes = streamBytes(metaStream);
    const xml = bytes ? utf8(bytes) : '';
    const { facts, history } = xmpFacts(xml);
    xmpHistory = history;
    push({ id: 'xmp', group: 'author', label: 'Metadata (XMP)', value: short(facts.join('; ') || `${bytes?.length ?? 0} bytes`), size: bytes?.length }, () => { root.delete(N('Metadata')); });
    if (history) {
      push({ id: 'history:xmp', group: 'history', label: 'Edit history in the metadata', value: `${history} recorded step${history === 1 ? '' : 's'}` }, () => {
        if (!bytes || root.get(N('Metadata')) !== meta) return;
        const cleaned = xml.replace(/<xmpMM:History>[\s\S]*?<\/xmpMM:History>/g, '').replace(/<xmpMM:DerivedFrom[\s\S]*?(\/>|<\/xmpMM:DerivedFrom>)/g, '');
        const out = new TextEncoder().encode(cleaned);
        const dict = metaStream.dict.clone(ctx);
        dict.delete(N('Filter')); dict.delete(N('DecodeParms')); dict.set(N('Length'), ctx.obj(out.length));
        const stream = ctx.stream(out, {});
        for (const [k2, v2] of dict.entries()) stream.dict.set(k2, v2);
        if (meta instanceof PDFRef) ctx.assign(meta, stream); else root.set(N('Metadata'), stream);
      });
    }
  }
  void xmpHistory;
  // Metadata of pages, pictures and forms.
  const metaKeys: { d: PDFDict }[] = [];
  for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
    if (unused.has(ref.objectNumber)) continue;
    const d = obj instanceof PDFStream ? obj.dict : obj instanceof PDFDict ? obj : undefined;
    if (d && d !== root && d.has(N('Metadata')) && (d.get(N('Type')) !== N('Catalog'))) metaKeys.push({ d });
  }
  if (metaKeys.length) push({ id: 'metadata:parts', group: 'author', label: 'Metadata on pages and pictures', value: `${metaKeys.length} part${metaKeys.length === 1 ? '' : 's'} of the file` }, () => { for (const { d } of metaKeys) d.delete(N('Metadata')); });

  // ---- Edit history ----
  const versions = countVersions(raw);
  if (versions > 1) push({ id: 'history:versions', group: 'history', label: 'Earlier versions', value: `${versions} saved versions are stored in the file` });
  if (unusedRefs.length) {
    let bytes = 0;
    for (const [, o] of unusedRefs) if (o instanceof PDFStream) bytes += o.getContentsSize();
    push({ id: 'history:unused', group: 'history', label: 'Unused parts left over from earlier edits', value: `${unusedRefs.length} part${unusedRefs.length === 1 ? '' : 's'}`, size: bytes });
  }

  // ---- Attachments ----
  const specs = new Map<PDFDict, { name: string; spec: PDFObject; key: string }>();
  const addSpec = (spec: PDFObject | undefined, key: string) => {
    const d = dictOf(ctx, spec);
    if (!d || !spec || specs.has(d)) return;
    const fname = stringText(d.get(N('UF')) ?? d.get(N('F'))) ?? 'Attachment';
    specs.set(d, { name: fname, spec, key });
  };
  const walkTree = (node: PDFObject | undefined, depth = 0) => {
    const d = dictOf(ctx, node);
    if (!d || depth > 16) return;
    const kids = arrayOf(ctx, d.get(N('Kids')));
    if (kids) for (let i = 0; i < kids.size(); i++) walkTree(kids.get(i), depth + 1);
    const arr = arrayOf(ctx, d.get(N('Names')));
    if (arr) for (let i = 0; i + 1 < arr.size(); i += 2) addSpec(arr.get(i + 1), `n${arr.get(i + 1) instanceof PDFRef ? (arr.get(i + 1) as PDFRef).objectNumber : i}`);
  };
  walkTree(dictOf(ctx, root?.get(N('Names')))?.get(N('EmbeddedFiles')));
  const AF = arrayOf(ctx, root?.get(N('AF')));
  if (AF) for (let i = 0; i < AF.size(); i++) addSpec(AF.get(i), `n${AF.get(i) instanceof PDFRef ? (AF.get(i) as PDFRef).objectNumber : `af${i}`}`);
  pages.forEach(({ dict }, p) => {
    const a = arrayOf(ctx, dict.get(N('Annots')));
    if (!a) return;
    for (let i = 0; i < a.size(); i++) {
      const ad = dictOf(ctx, a.get(i));
      if (ad?.get(N('Subtype')) === N('FileAttachment')) addSpec(ad.get(N('FS')), `p${p}a${a.get(i) instanceof PDFRef ? (a.get(i) as PDFRef).objectNumber : i}`);
    }
  });
  const dropSpec = (specDict: PDFDict) => {
    const dropFromTree = (node: PDFObject | undefined, depth = 0) => {
      const d = dictOf(ctx, node);
      if (!d || depth > 16) return;
      const kids = arrayOf(ctx, d.get(N('Kids')));
      if (kids) for (let i = 0; i < kids.size(); i++) dropFromTree(kids.get(i), depth + 1);
      const arr = arrayOf(ctx, d.get(N('Names')));
      if (arr) for (let i = arr.size() - 2; i >= 0; i -= 2) if (dictOf(ctx, arr.get(i + 1)) === specDict) { arr.remove(i + 1); arr.remove(i); }
    };
    dropFromTree(dictOf(ctx, root?.get(N('Names')))?.get(N('EmbeddedFiles')));
    const filter = (owner: PDFDict | undefined) => {
      const af = arrayOf(ctx, owner?.get(N('AF')));
      if (af) for (let i = af.size() - 1; i >= 0; i--) if (dictOf(ctx, af.get(i)) === specDict) af.remove(i);
    };
    filter(root);
    for (const { dict } of pages) {
      filter(dict);
      const a = arrayOf(ctx, dict.get(N('Annots')));
      if (a) for (let i = a.size() - 1; i >= 0; i--) {
        const ad = dictOf(ctx, a.get(i));
        if (ad?.get(N('Subtype')) === N('FileAttachment') && dictOf(ctx, ad.get(N('FS'))) === specDict) a.remove(i);
      }
    }
  };
  for (const [d, s] of specs) {
    const ef = dictOf(ctx, d.get(N('EF')));
    const file = ef?.get(N('F')) ?? ef?.get(N('UF'));
    const stream = file instanceof PDFRef ? ctx.lookup(file) : file;
    const sizeParam = stream instanceof PDFStream ? num(dictOf(ctx, stream.dict.get(N('Params')))?.get(N('Size'))) : undefined;
    const size = sizeParam ?? (stream instanceof PDFStream ? streamBytes(stream)?.length : undefined);
    const mime = stream instanceof PDFStream ? stream.dict.get(N('Subtype'))?.toString().replace('/', '').replace(/#2F/g, '/') : undefined;
    push({ id: `attachment:${s.key}`, group: 'attachments', label: s.name, value: [size !== undefined ? `${size} bytes` : '', mime ?? ''].filter(Boolean).join(', '), size }, () => dropSpec(d));
  }

  // ---- Scripts and actions ----
  const actionKind = (a: PDFObject | undefined): string | undefined => {
    const d = dictOf(ctx, a);
    const s = d?.get(N('S'));
    return s instanceof PDFName && SCRIPT_ACTIONS.has(s.decodeText()) ? s.decodeText() : undefined;
  };
  const actionText = (a: PDFObject | undefined): string => {
    const d = dictOf(ctx, a);
    const js = d?.get(N('JS'));
    const t = js instanceof PDFRef ? ctx.lookup(js) : js;
    const body = stringText(t) ?? (t instanceof PDFStream ? utf8(streamBytes(t) ?? new Uint8Array(0)) : '');
    return short(`${actionKind(a)}${body ? `: ${body}` : ''}`, 240);
  };
  const seenOwner = new Set<PDFDict>();
  const scriptOn = (owner: PDFDict | undefined, where: string, label: string, page?: number) => {
    if (!owner || seenOwner.has(owner)) return;
    seenOwner.add(owner);
    const a = owner.get(N('A'));
    if (actionKind(a)) push({ id: `script:${where}:A`, group: 'scripts', label, value: actionText(a), page }, () => { owner.delete(N('A')); });
    const aa = dictOf(ctx, owner.get(N('AA')));
    if (aa) for (const [k, v] of aa.entries()) {
      if (!actionKind(v)) continue;
      push({ id: `script:${where}:AA:${k.decodeText()}`, group: 'scripts', label: `${label} (on ${k.decodeText()})`, value: actionText(v), page }, () => { aa.delete(k); });
    }
  };
  const names = dictOf(ctx, root?.get(N('Names')));
  const jsTree = (node: PDFObject | undefined, depth = 0) => {
    const d = dictOf(ctx, node);
    if (!d || depth > 16) return;
    const kids = arrayOf(ctx, d.get(N('Kids')));
    if (kids) for (let i = 0; i < kids.size(); i++) jsTree(kids.get(i), depth + 1);
    const arr = arrayOf(ctx, d.get(N('Names')));
    if (arr) for (let i = 0; i + 1 < arr.size(); i += 2) {
      const nm = stringText(arr.get(i)) ?? `script ${i / 2 + 1}`;
      const act = arr.get(i + 1);
      const nameObj = arr.get(i);
      push({ id: `script:doc:${nm}`, group: 'scripts', label: `Document script "${nm}"`, value: actionText(act) }, () => {
        const arr2 = arrayOf(ctx, d.get(N('Names')));
        if (!arr2) return;
        for (let j = 0; j + 1 < arr2.size(); j += 2) if (arr2.get(j) === nameObj) { arr2.remove(j + 1); arr2.remove(j); break; }
      });
    }
  };
  jsTree(names?.get(N('JavaScript')));
  if (root) {
    const open = root.get(N('OpenAction'));
    if (actionKind(open)) push({ id: 'script:open', group: 'scripts', label: 'Runs when the file is opened', value: actionText(open) }, () => { root.delete(N('OpenAction')); });
    scriptOn(root, 'doc', 'When the document is closed, saved or printed');
  }
  pages.forEach(({ dict }, p) => {
    scriptOn(dict, `page${p}`, `Page ${p + 1} actions`, p);
    const a = arrayOf(ctx, dict.get(N('Annots')));
    if (a) for (let i = 0; i < a.size(); i++) {
      const v = a.get(i), ad = dictOf(ctx, v);
      scriptOn(ad, `annot${v instanceof PDFRef ? v.objectNumber : `${p}-${i}`}`, `Link or field on page ${p + 1}`, p);
    }
  });
  const form = dictOf(ctx, root?.get(N('AcroForm')));

  // ---- Form data ----
  const seenField = new Set<PDFDict>();
  const walkField = (node: PDFObject | undefined, prefix: string, depth = 0) => {
    const f = dictOf(ctx, node);
    if (!f || seenField.has(f) || depth > 32) return;
    seenField.add(f);
    const part = stringText(f.get(N('T')));
    const name = part ? (prefix ? `${prefix}.${part}` : part) : prefix;
    const ft = f.get(N('FT'));
    const type = ft instanceof PDFName ? ft.decodeText() : undefined;
    scriptOn(f, `field${node instanceof PDFRef ? node.objectNumber : name}`, `Form field "${name}"`);
    const kids = arrayOf(ctx, f.get(N('Kids')));
    if (type && type !== 'Sig' && f.has(N('V'))) {
      const v = f.lookup(N('V'));
      let value: string | undefined;
      if (type === 'Btn') value = v instanceof PDFName && v.decodeText() !== 'Off' ? `selected (${v.decodeText()})` : undefined;
      else if (v instanceof PDFArray) value = [...Array(v.size()).keys()].map((i) => stringText(v.lookup(i)) ?? '').filter(Boolean).join(', ');
      else value = stringText(v) ?? (v instanceof PDFStream ? utf8(streamBytes(v) ?? new Uint8Array(0)) : undefined);
      if (value) {
        const widgets: PDFDict[] = [];
        const collectWidgets = (d: PDFDict, depth2: number) => {
          if (d.get(N('Subtype')) === N('Widget') || d.has(N('Rect'))) widgets.push(d);
          const k = arrayOf(ctx, d.get(N('Kids')));
          if (k && depth2 < 8) for (let i = 0; i < k.size(); i++) { const kd = dictOf(ctx, k.get(i)); if (kd) collectWidgets(kd, depth2 + 1); }
        };
        collectWidgets(f, 0);
        push({ id: `form:${node instanceof PDFRef ? node.objectNumber : name}`, group: 'forms', label: `Form field "${name}"`, value: short(value) }, () => {
          if (type === 'Btn') {
            f.set(N('V'), N('Off'));
            for (const w of widgets) if (w.has(N('AS'))) w.set(N('AS'), N('Off'));
          } else {
            for (const k of ['V', 'DV', 'RV', 'I']) f.delete(N(k));
            for (const w of widgets) w.delete(N('AP'));
            form?.set(N('NeedAppearances'), ctx.obj(true));
          }
        });
      }
    }
    if (kids) for (let i = 0; i < kids.size(); i++) walkField(kids.get(i), name, depth + 1);
  };
  if (form) {
    const fields = arrayOf(ctx, form.get(N('Fields')));
    if (fields) for (let i = 0; i < fields.size(); i++) walkField(fields.get(i), '');
    const xfa = form.get(N('XFA'));
    if (xfa) {
      const target = xfa instanceof PDFRef ? ctx.lookup(xfa) : xfa;
      let size = 0;
      const count = (o: PDFObject | undefined) => { const v = o instanceof PDFRef ? ctx.lookup(o) : o; if (v instanceof PDFStream) size += v.getContentsSize(); };
      if (target instanceof PDFArray) for (let i = 0; i < target.size(); i++) count(target.get(i)); else count(target);
      push({ id: 'form:xfa', group: 'forms', label: 'Form data (XFA)', value: `${size} bytes of form data`, size }, () => { form.delete(N('XFA')); });
    }
  }
  pages.forEach(({ dict }, p) => {
    const a = arrayOf(ctx, dict.get(N('Annots')));
    if (a) for (let i = 0; i < a.size(); i++) {
      const v = a.get(i), ad = dictOf(ctx, v);
      if (ad?.get(N('Subtype')) === N('Widget') && !seenField.has(ad)) walkField(v, '');
      void p;
    }
  });

  // ---- Comments ----
  pages.forEach(({ dict }, p) => {
    const a = arrayOf(ctx, dict.get(N('Annots')));
    if (!a) return;
    for (let i = 0; i < a.size(); i++) {
      const v = a.get(i), ad = dictOf(ctx, v);
      const sub = ad?.get(N('Subtype'));
      if (!ad || !(sub instanceof PDFName) || NOT_COMMENTS.has(sub.decodeText())) continue;
      const body = stringText(ad.lookup(N('Contents'))) ?? '';
      const by = stringText(ad.lookup(N('T')));
      push({
        id: `comment:${v instanceof PDFRef ? v.objectNumber : `${p}-${i}`}`, group: 'comments', page: p,
        label: `${sub.decodeText() === 'Text' ? 'Note' : sub.decodeText()} on page ${p + 1}${by ? ` by ${by}` : ''}`, value: short(body),
      }, () => {
        const arr = arrayOf(ctx, dict.get(N('Annots')));
        if (!arr) return;
        const pop = ad.get(N('Popup'));
        for (let j = arr.size() - 1; j >= 0; j--) {
          const e = arr.get(j);
          if (e === v || dictOf(ctx, e) === ad || (pop && (e === pop || dictOf(ctx, e) === dictOf(ctx, pop)))) arr.remove(j);
        }
      });
    }
  });

  // ---- Hidden layers ----
  const oc = dictOf(ctx, root?.get(N('OCProperties')));
  const hidden = new Set<number>();
  const hiddenLayerItems: { ref: PDFRef; entry: Entry }[] = [];
  const layersToDrop = new Set<number>();
  if (oc) {
    const groups = arrayOf(ctx, oc.get(N('OCGs')));
    const config = dictOf(ctx, oc.get(N('D')));
    const refs = (a: PDFArray | undefined) => new Set<number>(a ? [...Array(a.size()).keys()].map((i) => a.get(i)).filter((x): x is PDFRef => x instanceof PDFRef).map((x) => x.objectNumber) : []);
    const off = refs(arrayOf(ctx, config?.get(N('OFF')))), on = refs(arrayOf(ctx, config?.get(N('ON'))));
    const baseOff = config?.get(N('BaseState')) === N('OFF');
    if (groups) for (let i = 0; i < groups.size(); i++) {
      const g = groups.get(i);
      if (!(g instanceof PDFRef)) continue;
      if (baseOff ? !on.has(g.objectNumber) : off.has(g.objectNumber)) hidden.add(g.objectNumber);
    }
    for (const n of hidden) {
      const ref = PDFRef.of(n);
      const d = dictOf(ctx, ref);
      const name = stringText(d?.get(N('Name'))) ?? `Layer ${n}`;
      const entry: Entry = { item: { id: `layer:${n}`, group: 'layers', label: `Hidden layer "${name}"`, value: 'Switched off, with its content still in the file' }, remove: () => { layersToDrop.add(n); } };
      hiddenLayerItems.push({ ref, entry });
      entries.push(entry);
    }
  }

  // ---- Thumbnails, and private application data ----
  const thumbs = pages.filter(({ dict }) => dict.has(N('Thumb')));
  if (thumbs.length) push({ id: 'thumbnails', group: 'thumbnails', label: 'Page thumbnails', value: `${thumbs.length} stored picture${thumbs.length === 1 ? '' : 's'}` }, () => { for (const { dict } of thumbs) dict.delete(N('Thumb')); });
  const piece = [root, ...pages.map((p) => p.dict)].filter((d): d is PDFDict => !!d && (d.has(N('PieceInfo')) || d.has(N('LastModified'))));
  if (piece.length) {
    const apps = new Set<string>();
    for (const d of piece) { const pi = dictOf(ctx, d.get(N('PieceInfo'))); if (pi) for (const [k] of pi.entries()) apps.add(k.decodeText()); }
    push({ id: 'app-data', group: 'app-data', label: 'Private data of other programs', value: apps.size ? `Kept by: ${[...apps].join(', ')}` : 'Last-modified stamps' }, () => { for (const d of piece) { d.delete(N('PieceInfo')); d.delete(N('LastModified')); } });
  }

  void isHiddenOc; void isImage;
  return {
    entries, versions, unused,
    finish() {
      if (!layersToDrop.size) return { layersComplete: true };
      const { complete } = removeHiddenLayerContent(ctx, hidden);
      if (complete && oc) {
        // Every use of the hidden layers is gone, so the layers themselves go too.
        dropRefs(ctx, arrayOf(ctx, oc.get(N('OCGs'))), layersToDrop);
        const d = dictOf(ctx, oc.get(N('D')));
        if (d) for (const k of ['OFF', 'ON', 'Order', 'RBGroups', 'Locked']) dropRefs(ctx, arrayOf(ctx, d.get(N(k))), layersToDrop);
      }
      return { layersComplete: complete };
    },
  };
}

async function digest(bytes: Uint8Array): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource));
  return [...h].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function summarise(entries: Entry[], pages: number, versions: number, sha256: string): DetailScan {
  const counts = Object.fromEntries(DETAIL_GROUPS.map((g) => [g, 0])) as Record<DetailGroup, number>;
  for (const e of entries) counts[e.item.group]++;
  const rank = (g: DetailGroup) => DETAIL_GROUPS.indexOf(g);
  const items = entries.map((e) => e.item).sort((a, b) => rank(a.group) - rank(b.group));
  return { ok: true, items, counts, pages, versions, sha256 };
}

/** What a PDF carries besides its pages. Read-only: a file locked by its author can be scanned too. */
export async function scanDetails(P: WrappedPdfiumModule, bytes: Uint8Array, opts: DetailsOptions = {}): Promise<DetailScan | { ok: false; refusal: DetailsRefusal }> {
  const password = opts.password ?? '';
  const opened = openPdf(P, bytes, password);
  if ('refusal' in opened) return { ok: false, refusal: opened.refusal };
  const { pages, encrypted } = opened;
  opened.close();
  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(bytes, { password: encrypted ? password : undefined, updateMetadata: false, preserveXFA: true });
  } catch {
    return { ok: false, refusal: 'damaged' };
  }
  const c = collect(pdf.context, bytes);
  return summarise(c.entries, pages, c.versions, await digest(bytes));
}

export type StripResult =
  | {
    ok: true; bytes: Uint8Array;
    /** The items that were chosen and found. */
    removed: DetailItem[];
    /** The saved copy scanned again from its bytes: what is still in it. */
    scan: DetailScan;
    /** Chosen items that are still in the saved copy (a layer whose content could not be read, say). */
    stillThere: DetailItem[];
  }
  | { ok: false; refusal: DetailsRefusal };

/**
 * Removes the items chosen. `choices` holds item ids and group names: a group name chooses every
 * item in the group. The file is rewritten in full, parts that nothing uses any more are dropped,
 * and the saved copy is scanned again.
 */
export async function stripDetails(P: WrappedPdfiumModule, bytes: Uint8Array, choices: string[], opts: DetailsOptions = {}): Promise<StripResult> {
  const password = opts.password ?? '';
  if (!choices.length) return { ok: false, refusal: 'nothing-chosen' };
  const opened = openPdf(P, bytes, password);
  if ('refusal' in opened) return { ok: false, refusal: opened.refusal };
  const { pages, encrypted } = opened;
  const why = editRefusal(P, opened, password);
  opened.close();
  if (why) return { ok: false, refusal: why };

  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(bytes, { password: encrypted ? password : undefined, updateMetadata: false, preserveXFA: true });
  } catch {
    return { ok: false, refusal: 'damaged' };
  }
  const ctx = pdf.context;
  const c = collect(ctx, bytes);
  const chosen = c.entries.filter((e) => choices.includes(e.item.id) || choices.includes(e.item.group));
  if (!chosen.length) return { ok: false, refusal: 'nothing-chosen' };
  for (const e of chosen) e.remove();
  c.finish();
  // Parts that nothing uses any more because of what was removed go. Parts that were already unused
  // go only when the edit history was chosen.
  const dropAllUnused = chosen.some((e) => e.item.id === 'history:unused');
  dropStructural(ctx);
  const reach = reachable(ctx);
  for (const [ref] of ctx.enumerateIndirectObjects()) {
    if (reach.has(ref.objectNumber)) continue;
    if (dropAllUnused || !c.unused.has(ref.objectNumber)) ctx.delete(ref);
  }
  if (encrypted) pdf.encrypt({ userPassword: password, ownerPassword: password, algorithm: 'AES-256', permissions: FULL_PERMISSIONS });
  let out: Uint8Array;
  try {
    out = await savePacked(pdf);
  } catch {
    return { ok: false, refusal: 'failed' };
  }
  const scan = await scanDetails(P, out, { password });
  if (!scan.ok) return { ok: false, refusal: 'failed' };
  const stillIds = new Set(scan.items.map((i) => i.id));
  void pages;
  return { ok: true, bytes: out, removed: chosen.map((e) => e.item).filter((i) => !stillIds.has(i.id)), scan, stillThere: chosen.map((e) => e.item).filter((i) => stillIds.has(i.id)) };
}

void PDFHexString; void PDFString;
