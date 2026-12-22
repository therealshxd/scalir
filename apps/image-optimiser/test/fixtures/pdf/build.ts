// Builds the shared set of test PDFs for every PDF tool, in memory, at test time. Nothing here is
// committed as a binary: the pictures are made from a seeded random generator, so a run always
// gives the same files (apart from the random keys and salts that encryption adds).
//
// Each case says what a tool should do with the file, so the compressor, and later the other PDF
// tools, can all be run over the same set.
import { readFileSync, existsSync } from 'node:fs';
import {
  PDFDocument, PDFHexString, PDFName, PDFRef, PDFString, StandardFonts,
  pushGraphicsState, concatTransformationMatrix, drawObject, popGraphicsState,
} from '@cantoo/pdf-lib';
import type { ImageDataLike } from '../../../src/core/types';

export type Refusal = 'password' | 'wrong-password' | 'locked' | 'signed' | 'damaged';

export interface CorpusCase {
  name: string;
  bytes: Uint8Array;
  /** What a tool is meant to do: change the file, or refuse it for this reason. */
  expect: 'edit' | Refusal;
  /** Password that opens the file, when it has one. */
  password?: string;
  /** What is in it, for the tests that want to look. */
  tags: string[];
  /** Number of form fields, when the file has a form. */
  fields?: number;
}

export interface Corpus { cases: CorpusCase[]; skipped: { name: string; why: string }[] }

export interface BuildDeps {
  encodeJpeg(image: ImageDataLike, quality: number, grey: boolean): Promise<Uint8Array>;
}

const root = (p: string) => new URL(`../../../${p}`, import.meta.url);
const A4: [number, number] = [595, 842];
const FIXED_DATE = new Date('2026-01-01T00:00:00Z');

/** A small seeded random generator (a linear congruential one), so the files never change. */
function rng(seed: number) {
  let x = seed >>> 0;
  return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const WORDS = 'the quarterly report shows growth across regions while costs held steady and the team delivered new services for customers in every market we serve'.split(' ');
function sentence(n: number, seed: number): string {
  const r = rng(seed);
  return Array.from({ length: n }, () => WORDS[Math.floor(r() * WORDS.length)]).join(' ');
}

/** A document with a fixed date, so nothing in it depends on the time of the run. */
async function newDoc(title?: string): Promise<PDFDocument> {
  const d = await PDFDocument.create({ updateMetadata: false });
  d.setCreationDate(FIXED_DATE);
  d.setModificationDate(FIXED_DATE);
  d.setProducer('Scalir test set');
  if (title) d.setTitle(title);
  return d;
}

// ---- Pixels ----

/** A scan of a letter: paper, rows of dark "words", a little noise. */
function scanPixels(w: number, h: number, seed: number, grain = false): ImageDataLike {
  const r = rng(seed), data = new Uint8ClampedArray(w * h * 4);
  const words = new Uint8Array(w * h);
  for (let line = 60; line < h - 60; line += 22) {
    for (let x = 50; x < w - 50;) {
      const len = 12 + Math.floor(r() * 50);
      for (let dy = 0; dy < 9; dy++) for (let dx = 0; dx < len && x + dx < w - 50; dx++) words[(line + dy) * w + x + dx] = 1;
      x += len + 8;
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, shade = 6 * Math.sin(y / 90) + (words[y * w + x] ? -190 : 0), n = grain ? 0 : r() < 0.15 ? Math.floor(r() * 7) - 3 : 0;
    // Grain is separate per colour, which is what makes a scan more than a few flat colours.
    const g = () => (grain ? Math.floor(r() * 5) - 2 : 0);
    data[i] = 246 + shade + n + g(); data[i + 1] = 243 + shade + n + g(); data[i + 2] = 232 + shade + n + g(); data[i + 3] = 255;
  }
  return { data, width: w, height: h };
}

/** A photograph-like picture: smooth colour fields with fine grain. */
function photoPixels(w: number, h: number, seed: number): ImageDataLike {
  const r = rng(seed), data = new Uint8ClampedArray(w * h * 4);
  const a = r() * 6, b = r() * 6;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, g = (r() - 0.5) * 14;
    data[i] = 128 + 110 * Math.sin(x / (30 + a) + y / 90) + g;
    data[i + 1] = 128 + 100 * Math.sin(y / (40 + b) - x / 120) + g;
    data[i + 2] = 128 + 90 * Math.cos((x + y) / 70) + g;
    data[i + 3] = 255;
  }
  return { data, width: w, height: h };
}

const toRgb = (img: ImageDataLike) => {
  const out = new Uint8Array(img.width * img.height * 3);
  for (let i = 0, o = 0; i < img.data.length; i += 4) { out[o++] = img.data[i]; out[o++] = img.data[i + 1]; out[o++] = img.data[i + 2]; }
  return out;
};
const toGrey = (img: ImageDataLike) => {
  const out = new Uint8Array(img.width * img.height);
  for (let i = 0, o = 0; i < img.data.length; i += 4) out[o++] = (img.data[i] * 0.3 + img.data[i + 1] * 0.59 + img.data[i + 2] * 0.11) | 0;
  return out;
};

// ---- Putting pictures on pages ----

let imageCounter = 0;
/** Draw an image XObject at x, y, w, h. */
function place(d: PDFDocument, page: ReturnType<PDFDocument['addPage']>, ref: PDFRef, x: number, y: number, w: number, h: number) {
  const name = `Im${++imageCounter}`;
  page.node.setXObject(PDFName.of(name), ref);
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(w, 0, 0, h, x, y), drawObject(name), popGraphicsState());
  void d;
}

const imageDict = (w: number, h: number, space: unknown, bits = 8) =>
  ({ Type: 'XObject', Subtype: 'Image', Width: w, Height: h, ColorSpace: space, BitsPerComponent: bits }) as never;

/** A letter-sized page that is one picture, as a scanner makes it. */
function fullPage(d: PDFDocument, ref: PDFRef) {
  const p = d.addPage(A4);
  place(d, p, ref, 0, 0, A4[0], A4[1]);
  return p;
}

const save = (d: PDFDocument, useObjectStreams = false) => d.save({ useObjectStreams, addDefaultPage: false, updateFieldAppearances: false });

async function textLines(d: PDFDocument, page: ReturnType<PDFDocument['addPage']>, title: string, lines: number, seed: number) {
  const font = await d.embedFont(StandardFonts.Helvetica);
  page.drawText(title, { x: 50, y: 800, size: 16, font });
  for (let i = 0; i < lines; i++) page.drawText(sentence(11, seed * 1000 + i), { x: 50, y: 770 - i * 12, size: 9, font });
}

// ---- Arabic, with the whole font embedded (pdf-lib's font support is not installed here) ----

export const FONT_CANDIDATES = {
  arabic: ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/dejavu/DejaVuSans.ttf', '/usr/share/fonts/TTF/DejaVuSans.ttf'],
  chinese: [
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc',
    '/usr/share/fonts/truetype/droid/DroidSansFallbackFull.ttf', '/usr/share/fonts/google-noto-cjk/NotoSansCJK-Regular.ttc',
  ],
};
export const findFont = (list: string[]) => list.find((p) => existsSync(p));

/** Glyph numbers for some characters, from a TrueType font's cmap (format 4 or 12). */
function glyphMap(ttf: Uint8Array, chars: number[]): Map<number, number> {
  const v = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength);
  const tables = v.getUint16(4);
  let cmap = 0;
  for (let i = 0; i < tables; i++) {
    const o = 12 + i * 16;
    if (String.fromCharCode(ttf[o], ttf[o + 1], ttf[o + 2], ttf[o + 3]) === 'cmap') cmap = v.getUint32(o + 8);
  }
  const subs = v.getUint16(cmap + 2);
  const out = new Map<number, number>();
  for (let i = 0; i < subs; i++) {
    const sub = cmap + v.getUint32(cmap + 4 + i * 8 + 4), format = v.getUint16(sub);
    if (format === 4) {
      const segs = v.getUint16(sub + 6) / 2, ends = sub + 14, starts = ends + segs * 2 + 2, deltas = starts + segs * 2, ranges = deltas + segs * 2;
      for (const c of chars) {
        if (out.has(c)) continue;
        for (let s = 0; s < segs; s++) {
          if (c > v.getUint16(ends + s * 2)) continue;
          if (c < v.getUint16(starts + s * 2)) break;
          const ro = v.getUint16(ranges + s * 2), delta = v.getInt16(deltas + s * 2);
          const g = ro === 0 ? (c + delta) & 0xffff : (v.getUint16(ranges + s * 2 + ro + (c - v.getUint16(starts + s * 2)) * 2) + delta) & 0xffff;
          if (g) out.set(c, g);
          break;
        }
      }
    } else if (format === 12) {
      const groups = v.getUint32(sub + 12);
      for (const c of chars) {
        for (let g = 0; g < groups; g++) {
          const o = sub + 16 + g * 12, s = v.getUint32(o), e = v.getUint32(o + 4);
          if (c >= s && c <= e) { out.set(c, v.getUint32(o + 8) + c - s); break; }
        }
      }
    }
  }
  return out;
}

/** Draw right-to-left text with a whole TrueType font as an embedded CID font (Identity-H). */
export async function embedWholeFont(d: PDFDocument, ttf: Uint8Array, text: string) {
  const codes = [...new Set([...text].map((c) => c.codePointAt(0)!))];
  const glyphs = glyphMap(ttf, codes);
  const ctx = d.context;
  const fontFile = ctx.register(ctx.flateStream(ttf, { Length1: ttf.length }));
  const descriptor = ctx.register(ctx.obj({
    Type: 'FontDescriptor', FontName: 'ABCDEF+TestSans', Flags: 4, FontBBox: [-1000, -300, 2000, 1000],
    ItalicAngle: 0, Ascent: 900, Descent: -200, CapHeight: 700, StemV: 80, FontFile2: fontFile,
  }));
  const cid = ctx.register(ctx.obj({
    Type: 'Font', Subtype: 'CIDFontType2', BaseFont: 'ABCDEF+TestSans',
    CIDSystemInfo: { Registry: PDFString.of('Adobe'), Ordering: PDFString.of('Identity'), Supplement: 0 },
    FontDescriptor: descriptor, DW: 600, CIDToGIDMap: 'Identity',
  }));
  const map = [...glyphs].map(([c, g]) => `<${g.toString(16).padStart(4, '0')}> <${c.toString(16).padStart(4, '0')}>`);
  const toUnicode = ctx.register(ctx.flateStream(
    `/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /Adobe-Identity-UCS def /CMapType 2 def\n` +
    `1 begincodespacerange <0000> <FFFF> endcodespacerange\n${map.length} beginbfchar\n${map.join('\n')}\nendbfchar\nendcmap end end`));
  const font = ctx.register(ctx.obj({
    Type: 'Font', Subtype: 'Type0', BaseFont: 'ABCDEF+TestSans', Encoding: 'Identity-H',
    DescendantFonts: [cid], ToUnicode: toUnicode,
  }));
  const hex = (s: string) => [...s].map((c) => (glyphs.get(c.codePointAt(0)!) ?? 0).toString(16).padStart(4, '0')).join('');
  return { font, hex };
}

// ---- The set ----

export async function buildCorpus(deps: BuildDeps): Promise<Corpus> {
  imageCounter = 0;
  const cases: CorpusCase[] = [];
  const skipped: Corpus['skipped'] = [];
  const add = (c: CorpusCase) => cases.push(c);
  const jpegRef = async (d: PDFDocument, img: ImageDataLike, quality: number, grey = false) => {
    const jpeg = await deps.encodeJpeg(img, quality, grey);
    return (await d.embedJpg(jpeg)).ref;
  };
  const flateRef = (d: PDFDocument, img: ImageDataLike, grey = false) =>
    d.context.register(d.context.flateStream(grey ? toGrey(img) : toRgb(img), imageDict(img.width, img.height, grey ? 'DeviceGray' : 'DeviceRGB')));

  // A photo brochure: real photographs (the repository's sample), shown at two sizes, with text.
  {
    const d = await newDoc('Brochure');
    const photo = (await d.embedJpg(readFileSync(root('samples/konigssee.jpg')))).ref;
    for (let i = 0; i < 3; i++) {
      const p = d.addPage(A4);
      await textLines(d, p, `Autumn collection ${i + 1}`, 6, i + 1);
      place(d, p, photo, 40, 330, 515, 390);
      place(d, p, photo, 40, 60, 200, 150);
    }
    add({ name: 'photo-brochure', bytes: await save(d), expect: 'edit', tags: ['jpeg', 'photo'] });
  }

  // Colour scan: one JPEG per page. Lossless scan: the same kind of page as Flate pixels. Grey scan.
  {
    const d = await newDoc();
    for (let i = 0; i < 3; i++) fullPage(d, await jpegRef(d, scanPixels(700, 990, 10 + i), 92));
    add({ name: 'scan-colour-jpeg', bytes: await save(d), expect: 'edit', tags: ['jpeg', 'scan'] });
  }
  {
    const d = await newDoc();
    for (let i = 0; i < 1; i++) fullPage(d, flateRef(d, scanPixels(480, 680, 20 + i, true)));
    add({ name: 'scan-lossless-flate', bytes: await save(d), expect: 'edit', tags: ['flate', 'scan'] });
  }
  {
    const d = await newDoc();
    for (let i = 0; i < 2; i++) fullPage(d, await jpegRef(d, scanPixels(700, 990, 30 + i), 92, true));
    fullPage(d, flateRef(d, scanPixels(700, 990, 33), true));
    add({ name: 'scan-grey', bytes: await save(d), expect: 'edit', tags: ['grey', 'scan'] });
  }

  // Black and white: CCITT group 4 (a blank page: every line is one "same as above" code), and a
  // 1-bit Flate bitmap of rows of words.
  {
    const d = await newDoc();
    const w = 1728, h = 2200, bits = new Uint8Array(h / 8 + 3);
    bits.fill(0xff, 0, h / 8);
    bits.set([0x00, 0x10, 0x01], h / 8); // end of facsimile block
    const ref = d.context.register(d.context.stream(bits, {
      ...(imageDict(w, h, 'DeviceGray', 1) as object), Filter: 'CCITTFaxDecode',
      DecodeParms: { K: -1, Columns: w, Rows: h },
    } as never));
    const p = fullPage(d, ref);
    await textLines(d, p, 'Faxed page', 3, 4);
    add({ name: 'bilevel-ccitt', bytes: await save(d), expect: 'edit', tags: ['ccitt', 'scan'] });
  }
  {
    const d = await newDoc();
    const w = 1700, h = 2200, stride = w / 8, raw = new Uint8Array(stride * h), r = rng(5);
    for (let line = 100; line < h - 100; line += 44) {
      for (let x = 100; x < w - 100;) {
        const len = 24 + Math.floor(r() * 90);
        for (let dy = 0; dy < 18; dy++) for (let dx = 0; dx < len && x + dx < w - 100; dx++) {
          const px = x + dx, i = (line + dy) * stride + (px >> 3);
          raw[i] |= 0x80 >> (px & 7);
        }
        x += len + 16;
      }
    }
    for (let i = 0; i < raw.length; i++) raw[i] ^= 0xff; // 1 = white, so the words are black
    fullPage(d, d.context.register(d.context.flateStream(raw, imageDict(w, h, 'DeviceGray', 1))));
    add({ name: 'bilevel-1bit-flate', bytes: await save(d), expect: 'edit', tags: ['1bit', 'scan'] });
  }

  // A logo with a soft edge: Flate pixels with an SMask.
  {
    const d = await newDoc();
    const w = 450, h = 340, img = photoPixels(w, h, 40), alpha = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) alpha[y * w + x] = Math.max(0, Math.min(255, 400 - Math.hypot(x - w / 2, y - h / 2) * 1.6));
    const mask = d.context.register(d.context.flateStream(alpha, imageDict(w, h, 'DeviceGray')));
    const ref = d.context.register(d.context.flateStream(toRgb(img), { ...(imageDict(w, h, 'DeviceRGB') as object), SMask: mask } as never));
    const p = d.addPage(A4);
    await textLines(d, p, 'Logo with transparency', 2, 6);
    place(d, p, ref, 50, 380, 400, 300);
    add({ name: 'transparent-logo', bytes: await save(d), expect: 'edit', tags: ['smask'] });
  }

  // The same picture on 30 pages: stored once.
  {
    const d = await newDoc();
    const ref = await jpegRef(d, photoPixels(640, 480, 50), 90);
    for (let i = 0; i < 30; i++) {
      const p = d.addPage(A4);
      await textLines(d, p, `Page ${i + 1}`, 2, 7);
      place(d, p, ref, 50, 300, 495, 371);
    }
    add({ name: 'shared-picture-30-pages', bytes: await save(d), expect: 'edit', tags: ['jpeg', 'shared'] });
  }

  // Many pages of text, kept small: 220 pages of 30 lines.
  {
    const d = await newDoc('Handbook');
    for (let i = 0; i < 220; i++) await textLines(d, d.addPage(A4), `Section ${i + 1}`, 30, i + 100);
    add({ name: 'many-pages-text', bytes: await save(d), expect: 'edit', tags: ['text', 'many-pages'] });
  }

  // Arabic text in an embedded font. Chinese needs a CJK font, which this machine does not have.
  const arabicFont = findFont(FONT_CANDIDATES.arabic);
  if (arabicFont) {
    const d = await newDoc();
    const lines = ['تقرير الربع الأول', 'نمت المبيعات في جميع المناطق بينما بقيت التكاليف مستقرة', 'وقدم الفريق خدمات جديدة للعملاء في كل سوق'];
    const { font, hex } = await embedWholeFont(d, new Uint8Array(readFileSync(arabicFont)), lines.join(''));
    const p = d.addPage(A4);
    p.node.setFontDictionary(PDFName.of('F9'), font);
    const stream = lines.map((l, i) => `BT /F9 16 Tf 60 ${780 - i * 30} Td <${hex(l)}> Tj ET`).join('\n');
    p.node.addContentStream(d.context.register(d.context.flateStream(stream)));
    add({ name: 'arabic-embedded-font', bytes: await save(d), expect: 'edit', tags: ['arabic', 'embedded-font'] });
  } else skipped.push({ name: 'arabic-embedded-font', why: 'DejaVu Sans is not installed on this machine' });
  if (!findFont(FONT_CANDIDATES.chinese)) skipped.push({ name: 'chinese-embedded-font', why: 'no CJK font is installed on this machine, and none is committed' });

  // CMYK pictures: DeviceCMYK, and an ICC-based CMYK profile (the profile here is a stand-in).
  for (const icc of [false, true]) {
    const d = await newDoc();
    const w = 420, h = 300, src = photoPixels(w, h, icc ? 61 : 60), raw = new Uint8Array(w * h * 4);
    for (let i = 0, o = 0; i < src.data.length; i += 4) {
      const c = 255 - src.data[i], m = 255 - src.data[i + 1], y = 255 - src.data[i + 2], k = Math.min(c, m, y) >> 2;
      raw[o++] = c - k; raw[o++] = m - k; raw[o++] = y - k; raw[o++] = k;
    }
    const space = icc ? [PDFName.of('ICCBased'), d.context.register(d.context.flateStream(new Uint8Array(256), { N: 4, Alternate: 'DeviceCMYK' }))] : 'DeviceCMYK';
    const ref = d.context.register(d.context.flateStream(raw, imageDict(w, h, space)));
    const p = d.addPage(A4);
    await textLines(d, p, icc ? 'Print picture with an ICC profile' : 'Print picture in CMYK', 2, 8);
    place(d, p, ref, 50, 330, 450, 321);
    add({ name: icc ? 'cmyk-icc' : 'cmyk-device', bytes: await save(d), expect: 'edit', tags: ['cmyk', icc ? 'icc' : 'device'] });
  }

  // A form with fields, and a photo.
  {
    const d = await newDoc();
    const p = d.addPage(A4), form = d.getForm(), font = await d.embedFont(StandardFonts.Helvetica);
    p.drawText('Booking form', { x: 60, y: 790, size: 20, font });
    const name = form.createTextField('name'); name.setText('Sam Lee'); name.addToPage(p, { x: 60, y: 740, width: 300, height: 24 });
    const agree = form.createCheckBox('agree'); agree.check(); agree.addToPage(p, { x: 60, y: 700, width: 16, height: 16 });
    place(d, p, await jpegRef(d, photoPixels(640, 480, 70), 92), 60, 300, 400, 300);
    add({ name: 'form-with-fields', bytes: await save(d), expect: 'edit', tags: ['form', 'jpeg'], fields: 2 });
  }

  // A photo document, for the files that are protected or damaged.
  const photoDoc = async () => {
    const d = await newDoc('Protected report');
    const ref = await jpegRef(d, photoPixels(700, 500, 80), 92);
    const p = d.addPage(A4);
    await textLines(d, p, 'Quarterly report', 4, 9);
    place(d, p, ref, 50, 330, 450, 321);
    return d;
  };
  {
    const d = await photoDoc();
    // As Acrobat saves a file with only an open password: every permission allowed. (pdf-lib names
    // none of them allowed unless asked, which would make this a different, restricted file.)
    d.encrypt({
      userPassword: 'sesame', ownerPassword: 'sesame',
      permissions: { printing: 'highResolution', modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true },
    });
    add({ name: 'password-to-open', bytes: await save(d), expect: 'password', password: 'sesame', tags: ['encrypted'] });
  }
  {
    const d = await photoDoc();
    d.encrypt({ ownerPassword: 'author', userPassword: '', permissions: { printing: false, modifying: false, copying: false } });
    add({ name: 'owner-locked', bytes: await save(d), expect: 'locked', tags: ['encrypted', 'permissions'] });
  }
  {
    // Opens with a password and is also restricted: opened with the user's password it is the
    // author's file, which Scalir leaves alone.
    const d = await photoDoc();
    d.encrypt({ userPassword: 'open', ownerPassword: 'author', permissions: { printing: 'lowResolution', copying: false, modifying: false } });
    add({ name: 'password-and-restricted', bytes: await save(d), expect: 'locked', password: 'open', tags: ['encrypted', 'permissions'] });
  }
  {
    // A signature field with a value and a byte range, as a signing tool leaves it.
    const d = await photoDoc();
    const ctx = d.context;
    const sig = ctx.register(ctx.obj({
      Type: 'Sig', Filter: 'Adobe.PPKLite', SubFilter: 'adbe.pkcs7.detached', ByteRange: [0, 100, 200, 300],
      Contents: PDFHexString.of('00'.repeat(64)), Name: PDFString.of('Jane Smith'),
    }));
    const page = d.getPage(0);
    const widget = ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Widget', FT: 'Sig', T: PDFString.of('Signature1'), V: sig, Rect: [0, 0, 0, 0], F: 132, P: page.ref }));
    page.node.set(PDFName.of('Annots'), ctx.obj([widget]));
    d.catalog.set(PDFName.of('AcroForm'), ctx.obj({ Fields: [widget], SigFlags: 3 }));
    add({ name: 'signed', bytes: await save(d), expect: 'signed', tags: ['signature'] });
  }
  {
    const whole = await save(await photoDoc());
    add({ name: 'damaged-truncated', bytes: whole.slice(0, Math.floor(whole.length * 0.4)), expect: 'damaged', tags: ['damaged'] });
    add({ name: 'damaged-not-a-pdf', bytes: new TextEncoder().encode('This is a text file with a .pdf name.'), expect: 'damaged', tags: ['damaged'] });
  }

  // Already small: low-quality pictures below the size worth touching, saved with object streams.
  {
    const d = await newDoc();
    for (let i = 0; i < 2; i++) {
      const p = d.addPage(A4);
      await textLines(d, p, `Already compressed ${i + 1}`, 10, 11 + i);
      place(d, p, await jpegRef(d, photoPixels(400, 300, 90 + i), 40), 50, 400, 300, 225);
    }
    add({ name: 'already-compressed', bytes: await save(d, true), expect: 'edit', tags: ['small', 'object-streams'] });
  }

  // Hidden details: metadata, an attachment and a script.
  {
    const d = await newDoc('Board minutes');
    const p = d.addPage(A4);
    await textLines(d, p, 'Nothing to see here', 1, 12);
    place(d, p, await jpegRef(d, photoPixels(640, 480, 95), 92), 50, 400, 300, 225);
    d.setAuthor('Jane Smith'); d.setCreator('Secret CRM 9'); d.setKeywords(['merger', 'confidential']);
    await d.attach(new TextEncoder().encode('salary,name\n90000,Jane'), 'salaries.csv', { mimeType: 'text/csv' });
    d.addJavaScript('hello', 'app.alert("hi")');
    add({ name: 'hidden-details', bytes: await save(d), expect: 'edit', tags: ['metadata', 'attachment', 'javascript'] });
  }

  return { cases, skipped };
}
