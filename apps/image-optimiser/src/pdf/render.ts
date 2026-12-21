// Page 1 of a PDF as a small PNG, for the before and after in the app. Runs in the PDF worker.
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import { heap } from './heap';

const FPDF_ANNOT = 0x01;   // draw form fields and comments, as a reader shows them
const BGRA = 4;

/** Page 1 drawn with its longest side `max` pixels, or null when the file will not open. */
export async function renderFirstPage(P: WrappedPdfiumModule, bytes: Uint8Array, password: string, max: number): Promise<Uint8Array | null> {
  const M = P.pdfium;
  const buf = M.wasmExports.malloc(Math.max(1, bytes.length));
  heap(P).set(bytes, buf);
  const doc = P.FPDF_LoadMemDocument(buf, bytes.length, password);
  if (!doc) { M.wasmExports.free(buf); return null; }
  let page = 0, bm = 0;
  try {
    page = P.FPDF_LoadPage(doc, 0);
    if (!page) return null;
    const pw = P.FPDF_GetPageWidthF(page), ph = P.FPDF_GetPageHeightF(page);
    if (!(pw > 0 && ph > 0)) return null;
    const scale = max / Math.max(pw, ph);
    const w = Math.max(1, Math.round(pw * scale)), h = Math.max(1, Math.round(ph * scale));
    bm = P.FPDFBitmap_CreateEx(w, h, BGRA, 0, 0);
    P.FPDFBitmap_FillRect(bm, 0, 0, w, h, 0xffffffff);
    P.FPDF_RenderPageBitmap(bm, page, 0, 0, w, h, 0, FPDF_ANNOT);
    const stride = P.FPDFBitmap_GetStride(bm), at = P.FPDFBitmap_GetBuffer(bm);
    const src = heap(P).subarray(at, at + stride * h);
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * stride + x * 4, o = (y * w + x) * 4;
      rgba[o] = src[i + 2]; rgba[o + 1] = src[i + 1]; rgba[o + 2] = src[i]; rgba[o + 3] = 255;
    }
    const canvas = new OffscreenCanvas(w, h);
    canvas.getContext('2d')!.putImageData(new ImageData(rgba, w, h), 0, 0);
    return new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
  } finally {
    if (bm) P.FPDFBitmap_Destroy(bm);
    if (page) P.FPDF_ClosePage(page);
    P.FPDF_CloseDocument(doc);
    M.wasmExports.free(buf);
  }
}
