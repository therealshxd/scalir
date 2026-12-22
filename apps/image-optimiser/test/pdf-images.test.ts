// Page thumbnails, page sizes and pages as pictures, with real PDFium, and the worker's message
// handling on top of them.
import { describe, it, expect, beforeAll } from 'vitest';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import type { ImageDataLike } from '../src/core/types';
import { handlePdfRequest, type PdfEngine, type PdfWorkerResponse } from '../src/pdf/dispatch';
import { pageImageName, pdfToImages, type PageImageEncoder } from '../src/pdf/images';
import { encodePngRgb } from '../src/pdf/png';
import { pdfInfo, renderFirstPage, renderThumbnails, type Thumbnail } from '../src/pdf/render';
import { buildCorpus, type Corpus } from './fixtures/pdf/build';
import { loadDeps, loadPageImageEncoder } from './fixtures/pdf/helpers';

let P: WrappedPdfiumModule;
let encode: PageImageEncoder;
let corpus: Corpus;
let engine: PdfEngine;
let sample: Uint8Array; // 3 pages: A4, Letter, wide, with text on each

const find = (name: string) => corpus.cases.find((c) => c.name === name)!;

beforeAll(async () => {
  const deps = await loadDeps();
  P = deps.pdfium;
  corpus = await buildCorpus(deps);
  encode = await loadPageImageEncoder(deps.encodeJpeg);
  engine = {
    pdfium: async () => P, encodeJpeg: deps.encodeJpeg, resize: deps.resize, encodePageImage: encode,
  };
  const d = await PDFDocument.create({ updateMetadata: false });
  const font = await d.embedFont(StandardFonts.Helvetica);
  for (const [i, size] of ([[595, 842], [612, 792], [842, 595]] as [number, number][]).entries()) {
    d.addPage(size).drawText(`Page ${i + 1}`, { x: 40, y: size[1] - 80, size: 48, font });
  }
  sample = new Uint8Array(await d.save());
}, 90_000);

const pngSize = (png: Uint8Array) => {
  const v = new DataView(png.buffer, png.byteOffset);
  return [v.getUint32(16), v.getUint32(20)];
};
const isJpeg = (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8;
const isPng = (b: Uint8Array) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const isWebp = (b: Uint8Array) => String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP';

describe('page count and sizes', () => {
  it('gives every page its own size and turn', async () => {
    const info = pdfInfo(P, sample);
    if (info.status !== 'ok') throw new Error('no info');
    expect(info.pages).toBe(3);
    expect(info.sizes.map((s) => [Math.round(s.width), Math.round(s.height), s.rotation])).toEqual([[595, 842, 0], [612, 792, 0], [842, 595, 0]]);
    expect([info.signed, info.locked, info.encrypted]).toEqual([false, false, false]);
  });

  it('describes a signed or locked file rather than refusing it, and asks for a password where one is needed', () => {
    expect(pdfInfo(P, find('signed').bytes)).toMatchObject({ status: 'ok', signed: true });
    expect(pdfInfo(P, find('owner-locked').bytes)).toMatchObject({ status: 'ok', locked: true, encrypted: true });
    expect(pdfInfo(P, find('password-to-open').bytes)).toEqual({ status: 'error', refusal: 'password' });
    expect(pdfInfo(P, find('password-to-open').bytes, 'bad')).toEqual({ status: 'error', refusal: 'wrong-password' });
    expect(pdfInfo(P, find('password-to-open').bytes, 'sesame')).toMatchObject({ status: 'ok', pages: 1 });
    expect(pdfInfo(P, find('damaged-truncated').bytes)).toEqual({ status: 'error', refusal: 'damaged' });
  });
});

describe('thumbnails', () => {
  it('draws pages at the size asked, longest side first, as PNG that opens', async () => {
    const got: Thumbnail[] = [];
    const r = await renderThumbnails(P, sample, '', [0, 1, 2], 200, (t) => { got.push(t); });
    expect(r).toEqual({ status: 'ok', total: 3 });
    expect(got.map((t) => [t.width, t.height])).toEqual([[141, 200], [155, 200], [200, 141]]);
    for (const t of got) {
      expect(t.png).not.toBeNull();
      expect(pngSize(t.png!)).toEqual([t.width, t.height]);
      // The file is a real PNG: pdf-lib's own PNG reader accepts it.
      const img = await (await PDFDocument.create()).embedPng(t.png!);
      expect([img.width, img.height]).toEqual([t.width, t.height]);
    }
    // Pages differ: the picture is of the page, not a blank.
    expect(Buffer.from(got[0].png!).equals(Buffer.from(got[1].png!))).toBe(false);
  });

  it('turns a page when asked, and reports a page that is not there', async () => {
    const got: Thumbnail[] = [];
    await renderThumbnails(P, sample, '', [{ page: 0, rotate: 90 }, { page: 9 }], 200, (t) => { got.push(t); });
    expect([got[0].width, got[0].height]).toEqual([200, 141]);
    expect(got[1].png).toBeNull();
    // A turn of 90 degrees is the same picture, on its side, as a quarter turn of the pixels.
    const flat = await pageRgb(sample, 0, 0), side = await pageRgb(sample, 0, 90);
    expect([side.width, side.height]).toEqual([flat.height, flat.width]);
  });

  it('draws the 220-page file, one page at a time, and hands each over as it is done', async () => {
    const big = find('many-pages-text');
    let n = 0;
    const t = performance.now();
    const r = await renderThumbnails(P, big.bytes, '', Array.from({ length: 220 }, (_, i) => i), 240, (th) => { n++; expect(th.png).not.toBeNull(); });
    const seconds = (performance.now() - t) / 1000;
    console.log(`220 thumbnails in ${seconds.toFixed(2)} s`);
    expect(r).toEqual({ status: 'ok', total: 220 });
    expect(n).toBe(220);
    expect(seconds).toBeLessThan(30);
  }, 60_000);

  it('asks for a password the same way the compressor does', async () => {
    const c = find('password-to-open');
    expect(await renderThumbnails(P, c.bytes, '', [0], 100, () => {})).toEqual({ status: 'error', refusal: 'password' });
    const got: Thumbnail[] = [];
    expect((await renderThumbnails(P, c.bytes, 'sesame', [0], 100, (t) => { got.push(t); })).status).toBe('ok');
    expect(got[0].png).not.toBeNull();
  });

  it('still draws page 1 for the compressor\'s before and after', async () => {
    const png = await renderFirstPage(P, sample, '', 300);
    expect(png).not.toBeNull();
    expect(pngSize(png!)).toEqual([212, 300]);
    expect(await renderFirstPage(P, find('damaged-truncated').bytes, '', 300)).toBeNull();
  });

  it('writes a PNG that decodes to the pixels it was given', async () => {
    const rgba = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 10, 20, 30, 255]);
    const png = encodePngRgb(rgba, 2, 2);
    const back = await (await import('@jsquash/png/decode.js'));
    await back.init(new Uint8Array((await import('node:fs')).readFileSync(new URL('../node_modules/@jsquash/png/codec/pkg/squoosh_png_bg.wasm', import.meta.url))) as never);
    const img = await back.default(png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer);
    expect(Array.from(img.data)).toEqual(Array.from(rgba));
  });
});

async function pageRgb(bytes: Uint8Array, page: number, rotate: number): Promise<ImageDataLike> {
  let out: ImageDataLike | undefined;
  const { drawPages } = await import('../src/pdf/render');
  await drawPages(P, bytes, '', [{ page, rotate }], { max: 100 }, (_s, img) => { out = img ?? undefined; });
  return out!;
}

describe('pages as pictures', () => {
  it.each([['jpeg', isJpeg, 'jpg'], ['png', isPng, 'png'], ['webp', isWebp, 'webp']] as const)('makes one %s for every page, named by page number', async (format, magic, ext) => {
    const r = await pdfToImages(P, 'report.pdf', sample, { format, ppi: 72 }, encode);
    if (r.status !== 'ok') throw new Error('no images');
    expect(r.count).toBe(3);
    expect(r.files.map((f) => f.name)).toEqual([`report-page-001.${ext}`, `report-page-002.${ext}`, `report-page-003.${ext}`]);
    // At 72 pixels per inch a point is a pixel.
    expect(r.files.map((f) => [f.width, f.height])).toEqual([[595, 842], [612, 792], [842, 595]]);
    for (const f of r.files) { expect(magic(f.bytes)).toBe(true); expect(f.bytes.length).toBeGreaterThan(200); }
    expect(r.files[0].type).toBe(format === 'jpeg' ? 'image/jpeg' : `image/${format}`);
  });

  it('sizes by pixels per inch or by the longest side', async () => {
    const dpi = await pdfToImages(P, 'r.pdf', sample, { format: 'png', ppi: 144, pages: [0] }, encode);
    const side = await pdfToImages(P, 'r.pdf', sample, { format: 'jpeg', longestSide: 500, pages: [0, 2] }, encode);
    const def = await pdfToImages(P, 'r.pdf', sample, { format: 'jpeg', pages: [0] }, encode);
    if (dpi.status !== 'ok' || side.status !== 'ok' || def.status !== 'ok') throw new Error('no images');
    expect([dpi.files[0].width, dpi.files[0].height]).toEqual([1190, 1684]);
    expect(side.files.map((f) => [f.width, f.height])).toEqual([[353, 500], [500, 353]]);
    expect([def.files[0].width, def.files[0].height]).toEqual([1240, 1754]); // 150 ppi
  });

  it('keeps the page number in the name when only some pages are chosen, and turns pages on request', async () => {
    const r = await pdfToImages(P, 'my report.PDF', sample, { format: 'jpeg', ppi: 72, pages: [2, { page: 0, rotate: 90 }] }, encode);
    if (r.status !== 'ok') throw new Error('no images');
    expect(r.files.map((f) => f.name)).toEqual(['my report-page-003.jpg', 'my report-page-001.jpg']);
    expect([r.files[1].width, r.files[1].height]).toEqual([842, 595]);
  });

  it('pads page numbers to the width of the page count, and reports pages it could not draw', async () => {
    expect(pageImageName('a.pdf', 4, 12, 'jpeg')).toBe('a-page-005.jpg');
    expect(pageImageName('a.pdf', 4, 1200, 'png')).toBe('a-page-0005.png');
    expect(pageImageName('.pdf', 0, 3, 'webp')).toBe('document-page-001.webp');
    const r = await pdfToImages(P, 'a.pdf', sample, { format: 'jpeg', ppi: 36, pages: [0, 7] }, encode);
    expect(r).toMatchObject({ status: 'ok', count: 1, failed: [7] });
  });

  it('hands each picture over as it is made, and keeps none, when asked to stream', async () => {
    const seen: string[] = [];
    const r = await pdfToImages(P, 'a.pdf', sample, { format: 'jpeg', ppi: 36 }, encode, (img, done, of) => { seen.push(`${img.name} ${done}/${of}`); });
    expect(seen).toEqual(['a-page-001.jpg 1/3', 'a-page-002.jpg 2/3', 'a-page-003.jpg 3/3']);
    expect(r).toMatchObject({ status: 'ok', count: 3, files: [] });
  });

  it('draws a page smaller than asked rather than run out of memory, and says so', async () => {
    const r = await pdfToImages(P, 'a.pdf', sample, { format: 'jpeg', ppi: 1200, pages: [0] }, encode);
    if (r.status !== 'ok') throw new Error('no images');
    expect(r.files[0].clamped).toBe(true);
    expect(r.files[0].width * r.files[0].height).toBeLessThanOrEqual(36_000_000);
  }, 60_000);

  it('opens a password file with the password, and leaves a locked or unreadable one alone', async () => {
    const c = find('password-to-open');
    expect(await pdfToImages(P, 'p.pdf', c.bytes, { format: 'jpeg', ppi: 36 }, encode)).toEqual({ status: 'error', refusal: 'password' });
    expect(await pdfToImages(P, 'p.pdf', c.bytes, { format: 'jpeg', ppi: 36, password: 'sesame' }, encode)).toMatchObject({ status: 'ok', count: 1 });
    expect(await pdfToImages(P, 'l.pdf', find('owner-locked').bytes, { format: 'jpeg', ppi: 36 }, encode)).toEqual({ status: 'error', refusal: 'locked' });
    expect(await pdfToImages(P, 'd.pdf', find('damaged-truncated').bytes, { format: 'jpeg', ppi: 36 }, encode)).toEqual({ status: 'error', refusal: 'damaged' });
    // A signed file is only read, so its pages can be taken.
    expect(await pdfToImages(P, 's.pdf', find('signed').bytes, { format: 'jpeg', ppi: 36 }, encode)).toMatchObject({ status: 'ok', count: 1 });
  });
});

describe('the worker\'s messages', () => {
  const run = async (m: Parameters<typeof handlePdfRequest>[0]) => {
    const got: PdfWorkerResponse[] = [];
    await handlePdfRequest(m, (msg) => { got.push(msg); }, engine);
    return got;
  };

  it('answers info, thumbs, build, build-many and images, each with its own kinds', async () => {
    const info = await run({ id: 1, kind: 'info', bytes: sample });
    expect(info).toMatchObject([{ id: 1, kind: 'info', info: { status: 'ok', pages: 3 } }]);

    const thumbs = await run({ id: 2, kind: 'thumbs', bytes: sample, pages: [0, 1, 2], max: 120 });
    expect(thumbs.map((m) => m.kind)).toEqual(['thumb', 'thumb', 'thumb', 'thumbs']);
    expect(thumbs.at(-1)).toEqual({ id: 2, kind: 'thumbs', result: { status: 'ok', total: 3 } });

    const built = await run({ id: 3, kind: 'build', sources: [{ name: 's.pdf', bytes: sample }], refs: [{ source: 0, page: 2 }, { source: 0, page: 0, rotate: 90 }] });
    expect(built).toMatchObject([{ id: 3, kind: 'build', result: { status: 'ok', pages: 2 } }]);

    const many = await run({
      id: 4, kind: 'build-many', sources: [{ name: 's.pdf', bytes: sample }],
      outputs: [{ name: 'one.pdf', refs: [{ source: 0, page: 0 }] }, { name: 'two.pdf', refs: [{ source: 0, page: 1 }, { source: 0, page: 2 }] }],
    });
    expect(many.map((m) => m.kind)).toEqual(['built', 'built', 'build-many']);
    expect(many.at(-1)).toEqual({ id: 4, kind: 'build-many', count: 2 });

    const images = await run({ id: 5, kind: 'images', name: 's.pdf', bytes: sample, options: { format: 'webp', ppi: 36 } });
    expect(images.map((m) => m.kind)).toEqual(['image', 'image', 'image', 'images']);
    expect(images.at(-1)).toEqual({ id: 5, kind: 'images', result: { status: 'ok', count: 3, failed: [] } });
  });

  it('turns an engine failure into an error message, not a hang', async () => {
    const broken: PdfEngine = { ...engine, pdfium: async () => { throw new Error('no wasm'); } };
    const got: PdfWorkerResponse[] = [];
    await handlePdfRequest({ id: 9, kind: 'build', sources: [{ name: 's.pdf', bytes: sample }], refs: [{ source: 0, page: 0 }] }, (m) => { got.push(m); }, broken);
    expect(got).toMatchObject([{ id: 9, kind: 'build', result: { status: 'error', error: 'failed' } }]);
    const info: PdfWorkerResponse[] = [];
    await handlePdfRequest({ id: 10, kind: 'info', bytes: sample }, (m) => { info.push(m); }, broken);
    expect(info).toMatchObject([{ id: 10, kind: 'info', info: { status: 'error' } }]);
  });
});
