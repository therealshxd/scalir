// What the PDF tests share: the real PDFium and JPEG encoder in Node, and a way to look inside a PDF.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { PDFDocument, PDFName, PDFRawStream } from '@cantoo/pdf-lib';
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import type { ImageDataLike } from '../../../src/core/types';
import type { PdfDeps } from '../../../src/pdf/compress';
import { heap } from '../../../src/pdf/heap';
import type { PageImageEncoder } from '../../../src/pdf/images';

const require = createRequire(import.meta.url);
const root = (p: string) => new URL(`../../../${p}`, import.meta.url);

/** Node builds of the codecs, given their WASM directly (the app's worker fetches them). */
export async function loadDeps(): Promise<PdfDeps & { encodeJpeg: PdfDeps['encodeJpeg'] }> {
  const { init } = require('@embedpdf/pdfium') as { init: (o: { wasmBinary: ArrayBuffer }) => Promise<WrappedPdfiumModule> };
  const pdfium = await init({ wasmBinary: readFileSync(require.resolve('@embedpdf/pdfium/pdfium.wasm')).buffer as ArrayBuffer });
  pdfium.PDFiumExt_Init();
  const jpeg = await import('@jsquash/jpeg/encode.js');
  await jpeg.init({ wasmBinary: readFileSync(root('node_modules/@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm')) } as never);
  return {
    pdfium,
    encodeJpeg: async (img, quality, grey) =>
      new Uint8Array(await jpeg.default(img as unknown as ImageData, { quality, color_space: grey ? 1 : 3 })),
    resize: async (img, w, h) => boxResize(img, w, h),
  };
}

/** A plain area-average downscale, standing in for the app's Lanczos resize. */
export function boxResize(img: ImageDataLike, w: number, h: number): ImageDataLike {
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

/** Reopen with PDFium: page count, text and permissions. Null when it will not open. */
export function pdfiumView(P: WrappedPdfiumModule, bytes: Uint8Array, password = '') {
  const M = P.pdfium;
  const buf = M.wasmExports.malloc(Math.max(1, bytes.length));
  heap(P).set(bytes, buf);
  const doc = P.FPDF_LoadMemDocument(buf, bytes.length, password);
  if (!doc) { M.wasmExports.free(buf); return null; }
  try {
    const pages = P.FPDF_GetPageCount(doc);
    let text = '';
    for (let i = 0; i < pages; i++) {
      const pg = P.FPDF_LoadPage(doc, i), tp = P.FPDFText_LoadPage(pg), n = P.FPDFText_CountChars(tp);
      const t = M.wasmExports.malloc((n + 1) * 2);
      // A page without text leaves the buffer as it was, so it is only read when something came back.
      const got = n > 0 ? P.FPDFText_GetText(tp, 0, n, t) : 0;
      text += (got > 1 ? M.UTF16ToString(t) : '') + '\n';
      M.wasmExports.free(t); P.FPDFText_ClosePage(tp); P.FPDF_ClosePage(pg);
    }
    return {
      pages, text,
      encrypted: P.FPDF_GetSecurityHandlerRevision(doc) > 0,
      permissions: P.FPDF_GetDocUserPermissions(doc) >>> 0,
    };
  } finally {
    P.FPDF_CloseDocument(doc);
    M.wasmExports.free(buf);
  }
}

/** The picture streams of a file, as pdf-lib reads them. */
export async function pictures(bytes: Uint8Array, password = '') {
  const lib = await PDFDocument.load(bytes, { password: password || undefined, updateMetadata: false });
  return lib.context.enumerateIndirectObjects()
    .map(([, o]) => o)
    .filter((o): o is PDFRawStream => o instanceof PDFRawStream && o.dict.get(PDFName.of('Subtype'))?.toString() === '/Image');
}

/** Node builds of the image tool's PNG and WebP encoders, as the PDF worker uses them. */
export async function loadPageImageEncoder(jpeg: PdfDeps['encodeJpeg']): Promise<PageImageEncoder> {
  const png = await import('@jsquash/png/encode.js');
  await png.init(readFileSync(root('node_modules/@jsquash/png/codec/pkg/squoosh_png_bg.wasm')) as never);
  const webp = await import('@jsquash/webp/encode.js');
  await webp.init({ wasmBinary: readFileSync(root('node_modules/@jsquash/webp/codec/enc/webp_enc_simd.wasm')) } as never);
  return async (format, image, quality) => {
    if (format === 'jpeg') return jpeg(image, quality, false);
    if (format === 'png') return new Uint8Array(await png.default(image as unknown as ImageData));
    return new Uint8Array(await webp.default(image as unknown as ImageData, { quality }));
  };
}
