// The check after a redaction. It reopens the saved file from its bytes, twice and independently
// (PDFium reads the pages, pdf-lib reads every object), and looks for each word in every place a
// word can be kept: the text of each page, the page content as stored, the properties, metadata,
// tags for screen readers, form fields and their stored appearances, form data, bookmarks, notes,
// attachments, and every other string, name and decoded stream in the file, object streams
// included. Where anything is found it says where. An empty list is a clean file.
//
// What it cannot see: words inside pictures (pixels are never read as text) and spellings that
// were not searched for. The app says so beside the result.
import { PDFDocument, PDFName, PDFStream, PDFString, PDFHexString } from '@cantoo/pdf-lib';
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import { openPdf, type PdfRefusal } from './guard';
import { heap } from './heap';
import { pageTextOf, wideString } from './pdfiumText';
import {
  N, assignRoles, isImage, slotsOf, streamBytes, stringBytes, stringText, type Place, type RoleInfo,
} from './scrub';
import { cleanWords, encodings, pageForms, snippet, wordsIn, wordsInStream } from './words';

export interface Leak {
  word: string;
  place: Place;
  /** A short sentence for the person: "Page 3 text", "Title", "Form field Name". */
  where: string;
  /** Zero-based page when the place is on a page. */
  page?: number;
  /** A few words around the match, so the person can see what is there. */
  found: string;
}

export interface PlaceCount { place: Place; checked: number; found: number }

export interface VerifyResult {
  clean: boolean;
  leaks: Leak[];
  /** What was looked at and what was found, for each kind of place. */
  places: PlaceCount[];
  /** For each word, how many times it was found in each kind of place. */
  byWord: Record<string, Partial<Record<Place, number>>>;
  words: string[];
  pages: number;
  objects: number;
  streams: number;
  /**
   * Attachments that are themselves compressed or packed (a zip, a PDF, a gzip): their stored bytes
   * were searched, but not what is inside them. The screen says so; removing the attachment is the fix.
   */
  uninspectedAttachments: number;
  /** False for an encrypted file: its bytes were read through pdf-lib's decryption only. */
  rawFileSearched: boolean;
  /** Set when the file could not be reopened to check. Then nothing is certain, and clean is false. */
  unreadable?: PdfRefusal;
  /** SHA-256 of the checked bytes, in hex, so the check can be tied to the download. */
  sha256: string;
}

export interface VerifyOptions { password?: string }

async function sha256(bytes: Uint8Array): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource));
  return [...h].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Starts like a PDF, a zip (also Office files), a gzip or another archive: its own content is packed. */
const isPacked = (b: Uint8Array) =>
  (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) || (b[0] === 0x50 && b[1] === 0x4b) || (b[0] === 0x1f && b[1] === 0x8b) ||
  (b[0] === 0x37 && b[1] === 0x7a) || (b[0] === 0x52 && b[1] === 0x61 && b[2] === 0x72);

const squash = (s: string) => s.replace(/\s+/g, '').normalize('NFKC');

const WHERE: Partial<Record<Place, string>> = {
  'page-content': 'Page content', title: 'Title', properties: 'Document properties', xmp: 'Metadata (XMP)',
  tag: 'Tags for screen readers', 'form-field': 'Form field', 'form-appearance': 'Form field appearance', xfa: 'Form data (XFA)',
  bookmark: 'Bookmark', annotation: 'Note or link', 'attachment-name': 'Attachment name', 'attachment-content': 'Attachment',
  javascript: 'Script', 'named-destination': 'Named destination', layer: 'Layer name', thumbnail: 'Thumbnail', 'app-data': 'Private application data',
  other: 'Other part of the file', 'unused-object': 'Unused part of the file', 'page-resources': 'Fonts and resources', 'file-bytes': 'File bytes',
};

/** What kind of place an object is, from its role and the key the value is stored under. */
export function placeFor(info: RoleInfo, key: string | undefined, isStream: boolean): Place {
  switch (info.role) {
    case 'page-content': return 'page-content';
    case 'page-resources': return 'page-resources';
    case 'page': return 'other';
    case 'properties': return key === 'Title' ? 'title' : 'properties';
    case 'xmp': return 'xmp';
    case 'tag': return 'tag';
    case 'form-field': return isStream ? 'form-appearance' : 'form-field';
    case 'xfa': return 'xfa';
    case 'bookmark': return 'bookmark';
    case 'annotation': return 'annotation';
    case 'attachment': return 'attachment-name';
    case 'attachment-content': return 'attachment-content';
    case 'javascript': return 'javascript';
    case 'named-destination': return 'named-destination';
    case 'layer': return 'layer';
    case 'thumbnail': return 'thumbnail';
    case 'app-data': return 'app-data';
    case 'unused': return 'unused-object';
    default: return 'other';
  }
}

export async function verifyRedactions(P: WrappedPdfiumModule, bytes: Uint8Array, wordsIn_: string[], opts: VerifyOptions = {}): Promise<VerifyResult> {
  const words = cleanWords(wordsIn_);
  const password = opts.password ?? '';
  const leaks: Leak[] = [];
  const counts = new Map<Place, PlaceCount>();
  const see = (place: Place, n = 1) => {
    const c = counts.get(place) ?? { place, checked: 0, found: 0 };
    c.checked += n;
    counts.set(place, c);
  };
  // Places PDFium reads as a whole: a second report of the same word from pdf-lib is the same leak.
  const SEEN_BY_PDFIUM = new Set<Place>(['title', 'properties', 'bookmark', 'annotation', 'attachment-name']);
  let pdfLibPass = false;
  const add = (leak: Leak) => {
    if (leaks.some((l) => l.word === leak.word && l.place === leak.place && (l.where === leak.where || (pdfLibPass && SEEN_BY_PDFIUM.has(l.place))))) return;
    leaks.push(leak);
  };
  const result = (extra: Partial<VerifyResult>, hash: string): VerifyResult => {
    const byWord: VerifyResult['byWord'] = {};
    for (const w of words) byWord[w] = {};
    for (const l of leaks) byWord[l.word][l.place] = (byWord[l.word][l.place] ?? 0) + 1;
    for (const c of counts.values()) c.found = leaks.filter((l) => l.place === c.place).length;
    return {
      clean: leaks.length === 0 && !extra.unreadable, leaks, places: [...counts.values()], byWord, words,
      pages: 0, objects: 0, streams: 0, uninspectedAttachments: 0, rawFileSearched: false, sha256: hash, ...extra,
    };
  };
  const hash = await sha256(bytes);
  if (!words.length) return result({}, hash);

  // ---- 1. PDFium: what a reader shows ----
  const opened = openPdf(P, bytes, password);
  if ('refusal' in opened) return result({ unreadable: opened.refusal }, hash);
  const pages = opened.pages;
  const wasEncrypted = opened.encrypted;
  try {
    for (let i = 0; i < pages; i++) {
      const page = P.FPDF_LoadPage(opened.doc, i);
      if (!page) continue;
      const tp = P.FPDFText_LoadPage(page);
      try {
        see('page-text');
        const text = pageTextOf(P, tp);
        const squashed = squash(text);
        for (const w of words) {
          // PDFium returns a right-to-left run backwards, so those words are looked for both ways.
          const hit = pageForms(w).find((f) => wordsIn(text, [f]).length || squashed.toLowerCase().includes(squash(f).toLowerCase()));
          if (hit !== undefined) add({ word: w, place: 'page-text', where: `Page ${i + 1} text`, page: i, found: snippet(text, hit) });
        }
        const annots = P.FPDFPage_GetAnnotCount(page);
        for (let a = 0; a < annots; a++) {
          const an = P.FPDFPage_GetAnnot(page, a);
          if (!an) continue;
          see('annotation');
          for (const key of ['Contents', 'T', 'Subj', 'RC', 'TU']) {
            const t = wideString(P, (b, l) => P.FPDFAnnot_GetStringValue(an, key, b, l));
            for (const w of wordsIn(t, words)) add({ word: w, place: 'annotation', where: `Page ${i + 1} note (${key})`, page: i, found: snippet(t, w) });
          }
          P.FPDFPage_CloseAnnot(an);
        }
      } finally {
        P.FPDFText_ClosePage(tp);
        P.FPDF_ClosePage(page);
      }
    }
    for (const tag of ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer']) {
      const t = wideString(P, (b, l) => P.FPDF_GetMetaText(opened.doc, tag, b, l));
      see(tag === 'Title' ? 'title' : 'properties');
      for (const w of wordsIn(t, words)) add({ word: w, place: tag === 'Title' ? 'title' : 'properties', where: tag === 'Title' ? 'Title' : `Document property ${tag}`, found: snippet(t, w) });
    }
    const walk = (parent: number, depth: number) => {
      for (let bm = P.FPDFBookmark_GetFirstChild(opened.doc, parent), n = 0; bm && n < 100_000; bm = P.FPDFBookmark_GetNextSibling(opened.doc, bm), n++) {
        see('bookmark');
        const t = wideString(P, (b, l) => P.FPDFBookmark_GetTitle(bm, b, l));
        for (const w of wordsIn(t, words)) add({ word: w, place: 'bookmark', where: 'Bookmark', found: snippet(t, w) });
        if (depth < 32) walk(bm, depth + 1);
      }
    };
    walk(0, 0);
    const files = P.FPDFDoc_GetAttachmentCount(opened.doc);
    for (let a = 0; a < files; a++) {
      const att = P.FPDFDoc_GetAttachment(opened.doc, a);
      see('attachment-name');
      const t = wideString(P, (b, l) => P.FPDFAttachment_GetName(att, b, l));
      for (const w of wordsIn(t, words)) add({ word: w, place: 'attachment-name', where: 'Attachment name', found: snippet(t, w) });
    }
  } finally {
    opened.close();
  }

  // ---- 2. pdf-lib: every object, string, name and decoded stream ----
  let lib: PDFDocument;
  try {
    lib = await PDFDocument.load(bytes, { password: wasEncrypted ? password : undefined, updateMetadata: false, preserveXFA: true, throwOnInvalidObject: false });
  } catch {
    return result({ unreadable: 'damaged', pages }, hash);
  }
  const ctx = lib.context;
  pdfLibPass = true;
  const roles = assignRoles(ctx);
  const forms = new Map(words.map((w) => [w, encodings(w)] as const));
  let objects = 0, streams = 0, uninspected = 0;
  const pageOf = (info: RoleInfo) => info.page;
  const describe = (info: RoleInfo, place: Place, key?: string) =>
    `${info.page !== undefined && (place === 'page-content' || place === 'annotation') ? `Page ${info.page + 1} ` : ''}${WHERE[place] ?? place}${key ? ` (${key})` : ''}`;
  const objStreamHits: { word: string }[] = [];

  for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
    objects++;
    const info = roles.get(ref.objectNumber) ?? { role: 'other' as const };
    const isStream = obj instanceof PDFStream;

    for (const slot of slotsOf(ctx, ref, obj)) {
      const v = slot.value;
      const place = placeFor(info, slot.key, false);
      if (v instanceof PDFString || v instanceof PDFHexString) {
        see(place);
        const text = stringText(v) ?? '';
        const raw = new TextDecoder('latin1').decode(stringBytes(v));
        const hit = new Set([...wordsIn(text, words), ...wordsIn(raw, words)]);
        // A string of two-byte characters stored without the byte order mark.
        const b = stringBytes(v);
        if (b.length % 2 === 0 && b.length) {
          let wide = '';
          for (let k = 0; k < b.length; k += 2) wide += String.fromCharCode((b[k] << 8) | b[k + 1]);
          for (const w of wordsIn(wide, words)) hit.add(w);
        }
        for (const w of hit) add({ word: w, place, where: describe(info, place, slot.key), page: pageOf(info), found: snippet(text || raw, w) });
      } else if (v instanceof PDFName) {
        const t = v.decodeText();
        for (const w of wordsIn(t, words)) { see(place); add({ word: w, place, where: describe(info, place, slot.key), page: pageOf(info), found: t }); }
      }
      if (slot.key) {
        for (const w of wordsIn(slot.key, words)) add({ word: w, place, where: describe(info, place, slot.key), page: pageOf(info), found: slot.key });
      }
    }

    if (isStream) {
      const s = obj as PDFStream;
      const type = s.dict.get(N('Type'));
      if (isImage(s)) { see('page-resources'); continue; }
      const data = streamBytes(s);
      streams++;
      const place = placeFor(info, undefined, true);
      see(place);
      if (!data) continue;
      if (info.role === 'attachment-content' && isPacked(data)) uninspected++;
      const hits = new Set(wordsInStream(data, words, info.role === 'page-content' || type === N('XObject') || s.dict.get(N('Subtype')) === N('Form'), forms));
      if (type === N('ObjStm') || type === N('XRef')) { for (const w of hits) objStreamHits.push({ word: w }); continue; }
      for (const w of hits) {
        add({ word: w, place, where: describe(info, place), page: pageOf(info), found: `in the stored data of object ${ref.objectNumber}` });
      }
    }
  }
  // Words found only inside an object stream that pdf-lib did not expand into objects.
  for (const { word } of objStreamHits) {
    if (!leaks.some((l) => l.word === word)) add({ word, place: 'other', where: 'Inside a packed group of objects', found: 'in an object stream' });
  }
  // A page's text found by PDFium is the same leak as the same page's content: one report is enough.
  for (let k = leaks.length - 1; k >= 0; k--) {
    const l = leaks[k];
    if (l.place === 'page-content' && leaks.some((o) => o.place === 'page-text' && o.word === l.word && o.page === l.page)) leaks.splice(k, 1);
  }

  // ---- 3. The raw bytes of the file, when they are readable as stored ----
  const encrypted = !!ctx.trailerInfo.Encrypt;
  if (!encrypted) {
    const stored = wordsInStream(bytes, words, false, forms);
    for (const w of stored) {
      if (!leaks.some((l) => l.word === w)) {
        add({ word: w, place: 'file-bytes', where: 'Somewhere in the file, outside any part we could read', found: 'in the raw bytes of the file' });
      }
    }
    see('file-bytes');
  }
  return result({ pages, objects, streams, uninspectedAttachments: uninspected, rawFileSearched: !encrypted }, hash);
}

// ---- The marked areas ----

export interface AreaCheck {
  page: number;
  rect: [number, number, number, number];
  /** Letters PDFium still finds in the area. */
  textChars: number;
  /** Share of the area drawn nearly black when the page is drawn again, 0 to 1. */
  darkShare: number;
  ok: boolean;
}

const FPDF_ANNOT = 0x01;
// Applying draws a solid block over each mark; a mark is checked when the area is mostly that block.
const DARK = 48;
const SOLID = 0.97;

/**
 * Draws the saved file's pages again and reads each marked area: no text left in it, and solid
 * black where the mark was. This reads the saved bytes, not the marks' own result.
 */
export function verifyAreas(
  P: WrappedPdfiumModule, bytes: Uint8Array, areas: { page: number; rect: [number, number, number, number] }[], opts: VerifyOptions = {},
): AreaCheck[] | { refusal: PdfRefusal } {
  const opened = openPdf(P, bytes, opts.password ?? '');
  if ('refusal' in opened) return opened;
  const M = P.pdfium;
  const out: AreaCheck[] = [];
  const num = M.wasmExports.malloc(16);
  try {
    for (const a of areas) {
      const [l, b, r, t] = [Math.min(a.rect[0], a.rect[2]), Math.min(a.rect[1], a.rect[3]), Math.max(a.rect[0], a.rect[2]), Math.max(a.rect[1], a.rect[3])];
      const page = a.page >= 0 && a.page < opened.pages ? P.FPDF_LoadPage(opened.doc, a.page) : 0;
      if (!page) { out.push({ page: a.page, rect: a.rect, textChars: 0, darkShare: 0, ok: false }); continue; }
      const tp = P.FPDFText_LoadPage(page);
      let bm = 0;
      try {
        const buf = M.wasmExports.malloc(2 * 4096);
        let text = '';
        try {
          const got = P.FPDFText_GetBoundedText(tp, l, t, r, b, buf, 4096);
          text = got > 1 ? M.UTF16ToString(buf) : '';
        } finally {
          M.wasmExports.free(buf);
        }
        const textChars = text.replace(/\s/g, '').length;
        const pw = P.FPDF_GetPageWidthF(page), ph = P.FPDF_GetPageHeightF(page);
        const scale = Math.min(2, 2400 / Math.max(pw, ph));
        const w = Math.max(1, Math.round(pw * scale)), h = Math.max(1, Math.round(ph * scale));
        bm = P.FPDFBitmap_CreateEx(w, h, 4, 0, 0);
        P.FPDFBitmap_FillRect(bm, 0, 0, w, h, 0xffffffff);
        P.FPDF_RenderPageBitmap(bm, page, 0, 0, w, h, 0, FPDF_ANNOT);
        const xs: number[] = [], ys: number[] = [];
        for (const [px, py] of [[l, b], [r, b], [l, t], [r, t]]) {
          P.FPDF_PageToDevice(page, 0, 0, w, h, 0, px, py, num, num + 4);
          xs.push(M.getValue(num, 'i32')); ys.push(M.getValue(num + 4, 'i32'));
        }
        // A point and a half in from each edge (less in a small area), so the soft edge of a
        // block that was saved as a picture is not counted.
        const wide = Math.max(...xs) - Math.min(...xs), high = Math.max(...ys) - Math.min(...ys);
        const inset = Math.max(0, Math.min(Math.ceil(scale * 1.5), Math.floor(Math.min(wide, high) / 4)));
        const x0 = Math.max(0, Math.min(...xs) + inset), x1 = Math.min(w - 1, Math.max(...xs) - inset);
        const y0 = Math.max(0, Math.min(...ys) + inset), y1 = Math.min(h - 1, Math.max(...ys) - inset);
        const stride = P.FPDFBitmap_GetStride(bm), at = P.FPDFBitmap_GetBuffer(bm), px = heap(P);
        let dark = 0, total = 0;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const i = at + y * stride + x * 4;
          total++;
          if (px[i] < DARK && px[i + 1] < DARK && px[i + 2] < DARK) dark++;
        }
        const darkShare = total ? dark / total : 0;
        out.push({ page: a.page, rect: a.rect, textChars, darkShare, ok: textChars === 0 && darkShare >= SOLID });
      } finally {
        if (bm) P.FPDFBitmap_Destroy(bm);
        P.FPDFText_ClosePage(tp);
        P.FPDF_ClosePage(page);
      }
    }
  } finally {
    M.wasmExports.free(num);
    opened.close();
  }
  return out;
}
