// The PDF compressor on PDFs built here: real PDFium and pdf-lib, our JPEG encoder, in Node.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import {
  PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFString, StandardFonts,
  pushGraphicsState, concatTransformationMatrix, drawObject, popGraphicsState,
} from '@cantoo/pdf-lib';
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import { compressPdf, PDF_GOALS, type PdfDeps, type PdfOptions } from '../src/pdf/compress';
import type { ImageDataLike } from '../src/core/types';
import { heap } from '../src/pdf/heap';

const require = createRequire(import.meta.url);
const root = (p: string) => new URL(`../${p}`, import.meta.url);
const JPG = readFileSync(root('samples/konigssee.jpg'));
const PNG = readFileSync(root('samples/product-cutout.png'));

let deps: PdfDeps;

beforeAll(async () => {
  // Node builds of the codecs, given their WASM directly (the app's worker fetches them).
  const { init } = require('@embedpdf/pdfium') as { init: (o: { wasmBinary: ArrayBuffer }) => Promise<WrappedPdfiumModule> };
  const pdfium = await init({ wasmBinary: readFileSync(require.resolve('@embedpdf/pdfium/pdfium.wasm')).buffer as ArrayBuffer });
  pdfium.PDFiumExt_Init();
  const jpeg = await import('@jsquash/jpeg/encode.js');
  await jpeg.init({ wasmBinary: readFileSync(root('node_modules/@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm')) } as never);
  deps = {
    pdfium,
    encodeJpeg: async (img, quality, grey) =>
      new Uint8Array(await jpeg.default(img as unknown as ImageData, { quality, color_space: grey ? 1 : 3 })),
    resize: async (img, w, h) => boxResize(img, w, h),
  };
}, 30_000);

/** A plain area-average downscale, standing in for the app's Lanczos resize. */
function boxResize(img: ImageDataLike, w: number, h: number): ImageDataLike {
  const out = new Uint8ClampedArray(w * h * 4), sx = img.width / w, sy = img.height / h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
    const y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    const sum = [0, 0, 0]; let n = 0;
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
      const i = (yy * img.width + xx) * 4; sum[0] += img.data[i]; sum[1] += img.data[i + 1]; sum[2] += img.data[i + 2]; n++;
    }
    const o = (y * w + x) * 4; out[o] = sum[0] / n; out[o + 1] = sum[1] / n; out[o + 2] = sum[2] / n; out[o + 3] = 255;
  }
  return { data: out, width: w, height: h };
}

const A4: [number, number] = [595, 842];
const run = (bytes: Uint8Array, opts: Partial<PdfOptions> = {}, name = 'file.pdf') =>
  compressPdf(name, bytes, { goal: 'email', ...opts }, deps);

async function photoPdf(pages = 1, text = 'Quarterly report'): Promise<PDFDocument> {
  const d = await PDFDocument.create();
  const img = await d.embedJpg(JPG);
  const font = await d.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) {
    const p = d.addPage(A4);
    p.drawText(`${text} ${i + 1}`, { x: 50, y: 780, size: 18, font });
    p.drawImage(img, { x: 50, y: 400, width: 300, height: 146 });
  }
  return d;
}

const save = (d: PDFDocument) => d.save();

/** Reopen with PDFium: page count, text and the image dictionaries. */
async function inspect(bytes: Uint8Array, password = '') {
  const P = deps.pdfium, M = P.pdfium;
  const buf = M.wasmExports.malloc(bytes.length);
  heap(P).set(bytes, buf);
  const doc = P.FPDF_LoadMemDocument(buf, bytes.length, password);
  if (!doc) { M.wasmExports.free(buf); return null; }
  let text = '';
  const pages = P.FPDF_GetPageCount(doc);
  for (let i = 0; i < pages; i++) {
    const pg = P.FPDF_LoadPage(doc, i), tp = P.FPDFText_LoadPage(pg), n = P.FPDFText_CountChars(tp);
    const t = M.wasmExports.malloc((n + 1) * 2);
    P.FPDFText_GetText(tp, 0, n, t);
    text += M.UTF16ToString(t) + '\n';
    M.wasmExports.free(t); P.FPDFText_ClosePage(tp); P.FPDF_ClosePage(pg);
  }
  const encrypted = P.FPDF_GetSecurityHandlerRevision(doc) > 0;
  const permissions = P.FPDF_GetDocUserPermissions(doc) >>> 0;  // what the file allows, not what the owner may do
  P.FPDF_CloseDocument(doc); M.wasmExports.free(buf);
  const lib = await PDFDocument.load(bytes, { password: password || undefined });
  const images = lib.context.enumerateIndirectObjects()
    .map(([, o]) => o)
    .filter((o): o is PDFRawStream => o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype'))?.toString() === '/Image');
  return { pages, text, encrypted, permissions, images };
}

describe('compressPdf', () => {
  it('has the four purposes, Email first', () => {
    expect(PDF_GOALS.map((g) => g.id)).toEqual(['email', 'web', 'print', 'smallest']);
  });

  it('shrinks the photos, and keeps the pages and the text exactly', async () => {
    const before = await save(await photoPdf(2));
    const r = await run(before, {}, 'report.pdf');
    expect(r.status).toBe('ok');
    expect(r.action).toBe('compressed');
    expect(r.outName).toBe('report.pdf');
    expect(r.outType).toBe('application/pdf');
    expect(r.newBytes).toBeLessThan(before.length * 0.5);
    const a = (await inspect(before))!, b = (await inspect(r.outBytes!))!;
    expect(b.pages).toBe(2);
    expect(b.text).toBe(a.text);
    // Shown 300 pt wide (4.2 in), so Email's 150 ppi needs about 625 px.
    const w = Number(b.images[0].dict.get(PDFName.of('Width'))?.toString());
    expect(w).toBeGreaterThan(600);
    expect(w).toBeLessThan(700);
  });

  it('gives each purpose its own size: Smallest < Email < Print', async () => {
    const before = await save(await photoPdf());
    const size = async (goal: PdfOptions['goal']) => (await run(before, { goal })).newBytes;
    const [smallest, email, print] = [await size('smallest'), await size('email'), await size('print')];
    expect(smallest).toBeLessThan(email);
    expect(email).toBeLessThan(print);
    expect(print).toBeLessThan(before.length);
  });

  it('returns a text-only PDF unchanged, never bigger', async () => {
    const d = await PDFDocument.create();
    d.addPage(A4).drawText('Only words here', { x: 50, y: 780, size: 12, font: await d.embedFont(StandardFonts.Helvetica) });
    const before = await save(d);
    const r = await run(before);
    expect(r.status).toBe('ok');
    expect(r.action).toBe('kept');
    expect(r.outBytes).toBe(before);
    expect(r.message).toMatch(/unchanged/);
  });

  it('keeps transparency', async () => {
    const d = await PDFDocument.create();
    const logo = await d.embedPng(PNG);
    d.addPage(A4).drawImage(logo, { x: 50, y: 400, width: 200, height: 200 });
    const r = await run(await save(d));
    expect(r.action).toBe('compressed');
    const shrunk = (await inspect(r.outBytes!))!.images.filter((i) => i.dict.get(PDFName.of('Filter'))?.toString() === '/DCTDecode');
    expect(shrunk).toHaveLength(1);
    expect(shrunk[0].dict.get(PDFName.of('SMask'))).toBeDefined();
  });

  it('keeps a picture shared by many pages as one picture', async () => {
    const r = await run(await save(await photoPdf(5)));
    expect(r.action).toBe('compressed');
    expect((await inspect(r.outBytes!))!.images).toHaveLength(1);
  });

  it('keeps flat-colour graphics sharp instead of turning them into JPEG', async () => {
    const d = await PDFDocument.create();
    const w = 900, h = 600, raw = new Uint8Array(w * h * 3);
    // Coloured bands with black "text" scattered over them: few colours, but too much to skip.
    let seed = 7;
    for (let i = 0; i < w * h; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const band = Math.floor((i % w) / 150) * 40;
      raw.set(seed % 3 === 0 ? [0, 0, 0] : [band, 255 - band, 128], i * 3);
    }
    const stream = d.context.flateStream(raw, { Type: 'XObject', Subtype: 'Image', Width: w, Height: h, ColorSpace: 'DeviceRGB', BitsPerComponent: 8 });
    const ref = d.context.register(stream);
    const page = d.addPage(A4);
    page.node.setXObject(PDFName.of('Im0'), ref);
    page.pushOperators(...pushImage('Im0', 50, 300, 450, 300));
    const before = await save(d);
    expect(before.length).toBeGreaterThan(20_000);
    const r = await run(before);
    const filters = (await inspect(r.outBytes!))!.images.map((i) => i.dict.get(PDFName.of('Filter'))?.toString());
    expect(filters).not.toContain('/DCTDecode');
  });

  it('keeps print colours on Print and converts them for screens on Email', async () => {
    const d = await PDFDocument.create();
    const w = 1200, h = 900, raw = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, n = (x * 7919 + y * 104729) % 97;
      raw.set([(x / 5 + n) & 255, (y / 4 + n) & 255, ((x + y) / 8) & 255, n], i);
    }
    const ref = d.context.register(d.context.flateStream(raw, { Type: 'XObject', Subtype: 'Image', Width: w, Height: h, ColorSpace: 'DeviceCMYK', BitsPerComponent: 8 }));
    const page = d.addPage(A4);
    page.node.setXObject(PDFName.of('Im0'), ref);
    page.pushOperators(...pushImage('Im0', 50, 300, 300, 225));
    const before = await save(d);
    const print = await run(before, { goal: 'print' });
    const space = async (b: Uint8Array) => (await inspect(b))!.images[0].dict.get(PDFName.of('ColorSpace'))?.toString();
    expect(await space(print.outBytes!)).toBe('/DeviceCMYK');
    const email = await run(before, { goal: 'email' });
    expect(email.action).toBe('compressed');
    expect(await space(email.outBytes!)).toBe('/DeviceRGB');
  });

  it('sizes a picture inside a scaled-up form by how big it is on the page', async () => {
    // The photo is drawn 60 x 29 in the form's own space, and the form is drawn 8 times bigger, so
    // on the page it is 480 pt (6.7 in) wide: Email's 150 ppi needs about 1000 px, not 125.
    const d = await PDFDocument.create();
    const img = await d.embedJpg(JPG);
    const form = d.context.register(d.context.stream('q 60 0 0 29 0 0 cm /Im0 Do Q', {
      Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 60, 29], Resources: { XObject: { Im0: img.ref } },
    }));
    const page = d.addPage(A4);
    page.node.setXObject(PDFName.of('Fm0'), form);
    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(8, 0, 0, 8, 50, 300), drawObject('Fm0'), popGraphicsState());
    const r = await run(await save(d));
    expect(r.action).toBe('compressed');
    const w = Number((await inspect(r.outBytes!))!.images[0].dict.get(PDFName.of('Width'))?.toString());
    expect(w).toBeGreaterThan(950);
    expect(w).toBeLessThan(1100);
  });

  it('keeps ICC-based print colours on Print', async () => {
    const d = await PDFDocument.create();
    const w = 1200, h = 900, raw = new Uint8Array(w * h * 4);
    for (let i = 0; i < raw.length; i++) raw[i] = (i * 2654435761) >>> 24;
    const icc = d.context.register(d.context.flateStream(new Uint8Array(200), { N: 4, Alternate: 'DeviceCMYK' }));
    const ref = d.context.register(d.context.flateStream(raw, { Type: 'XObject', Subtype: 'Image', Width: w, Height: h, ColorSpace: [PDFName.of('ICCBased'), icc], BitsPerComponent: 8 }));
    const page = d.addPage(A4);
    page.node.setXObject(PDFName.of('Im0'), ref);
    page.pushOperators(...pushImage('Im0', 50, 300, 300, 225));
    const r = await run(await save(d), { goal: 'print' });
    const filters = r.outBytes ? (await inspect(r.outBytes))!.images.map((i) => i.dict.get(PDFName.of('Filter'))?.toString()) : [];
    expect(filters).not.toContain('/DCTDecode');
  });

  describe('files it must not change', () => {
    it('asks for the password, says when it is wrong, and keeps the password on the result', async () => {
      const d = await photoPdf();
      d.encrypt({ userPassword: 'sesame', ownerPassword: 'sesame', permissions: { printing: 'highResolution', modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true } });
      const before = await save(d);
      expect((await run(before)).refusal).toBe('password');
      const wrong = await run(before, { password: 'nope' });
      expect(wrong.refusal).toBe('wrong-password');
      expect(wrong.message).toMatch(/did not open/);
      const r = await run(before, { password: 'sesame' });
      expect(r.action).toBe('compressed');
      expect(r.newBytes).toBeLessThan(before.length);
      expect(await inspect(r.outBytes!)).toBeNull(); // no password, no entry
      const opened = (await inspect(r.outBytes!, 'sesame'))!;
      expect(opened.encrypted).toBe(true);
      // Printing, copying and changing stay allowed, as they were in the original.
      expect(opened.permissions & (4 | 8 | 16 | 32 | 2048)).toBe(4 | 8 | 16 | 32 | 2048);
      expect(opened.text).toContain('Quarterly report 1');
      // Only the new cross-reference stream: the old file's one is not copied in as a stray object.
      expect(new TextDecoder('latin1').decode(r.outBytes!).match(/\/Type\s*\/XRef\b/g)).toHaveLength(1);
    });

    it('leaves a restricted file alone even when the owner password is given', async () => {
      // Same password for opening and owning, printing not allowed: the password opens everything,
      // but the file says no printing, so it must not come back without that restriction.
      const same = await photoPdf();
      same.encrypt({ userPassword: 'sesame', ownerPassword: 'sesame', permissions: { printing: false } });
      expect((await run(await save(same), { password: 'sesame' })).refusal).toBe('locked');
      // Different passwords: the owner's one must not turn into the open password either.
      const split = await photoPdf();
      split.encrypt({ userPassword: 'reader', ownerPassword: 'author', permissions: { printing: false, modifying: false } });
      expect((await run(await save(split), { password: 'author' })).refusal).toBe('locked');
      expect((await run(await save(split), { password: 'reader' })).refusal).toBe('locked');
    });

    it('leaves a file locked by its author alone', async () => {
      const d = await photoPdf();
      d.encrypt({ ownerPassword: 'author', userPassword: '', permissions: { printing: false, modifying: false } });
      const r = await run(await save(d));
      expect(r.status).toBe('error');
      expect(r.refusal).toBe('locked');
      expect(r.outBytes).toBeUndefined();
    });

    it('leaves a signed file alone', async () => {
      const d = await photoPdf();
      const ctx = d.context;
      const sig = ctx.register(ctx.obj({
        Type: 'Sig', Filter: 'Adobe.PPKLite', SubFilter: 'adbe.pkcs7.detached', ByteRange: [0, 10, 20, 30],
        Contents: PDFHexString.of('00'.repeat(32)),
      }));
      const page = d.getPage(0);
      const widget = ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Widget', FT: 'Sig', T: PDFString.of('Signature1'), V: sig, Rect: [0, 0, 0, 0], P: page.ref }));
      page.node.set(PDFName.of('Annots'), ctx.obj([widget]));
      d.catalog.set(PDFName.of('AcroForm'), ctx.obj({ Fields: [widget], SigFlags: 3 }));
      const r = await run(await save(d));
      expect(r.refusal).toBe('signed');
      expect(r.message).toMatch(/signature/);
    });

    it('says so for a damaged file or one that is not a PDF', async () => {
      expect((await run(new TextEncoder().encode('not a pdf at all'))).refusal).toBe('damaged');
      const good = await save(await photoPdf(3));
      expect((await run(good.slice(0, Math.floor(good.length * 0.4)))).status).toBe('error');
      expect((await run(new Uint8Array(0))).refusal).toBe('damaged');
    });
  });
});

/** Content-stream operators that draw an image XObject at x, y, w, h. */
const pushImage = (name: string, x: number, y: number, w: number, h: number) =>
  [pushGraphicsState(), concatTransformationMatrix(w, 0, 0, h, x, y), drawObject(name), popGraphicsState()];
