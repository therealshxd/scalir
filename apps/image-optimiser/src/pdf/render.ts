// Drawing PDF pages with PDFium, for the page thumbnails, the before-and-after of the compressor and
// the page-to-image tool. One page is drawn, handed over and freed before the next, so a 200-page
// file never holds more than one bitmap. Runs in the PDF worker.
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import type { ImageDataLike } from '../core/types';
import { heap } from './heap';
import { openPdf, type PdfRefusal } from './guard';
import { encodePngRgb } from './png';

const FPDF_ANNOT = 0x01;            // draw form fields and comments, as a reader shows them
const FPDF_REVERSE_BYTE_ORDER = 0x10; // give red, green, blue, so no swap loop is needed
const BGRA = 4;

/** Pixels in one page picture, at most. 36 million is a 144 MB bitmap: past that a phone gives up. */
export const MAX_PAGE_PIXELS = 36_000_000;

export type Rotation = 0 | 90 | 180 | 270;

/** How big to draw: the longest side in pixels, or pixels per inch (a page is 72 points to the inch). */
export type DrawSize = { max: number; ppi?: undefined } | { ppi: number; max?: undefined };

/** A page to draw (counting from 0), turned clockwise by `rotate` degrees on top of its own turn. */
export interface PageSel { page: number; rotate?: number }

export interface DrawnPage extends ImageDataLike { clamped: boolean }

export const normaliseRotation = (deg: number): Rotation => ((((Math.round(deg / 90) * 90) % 360) + 360) % 360) as Rotation;

/** The page as RGBA pixels, or null when PDFium cannot draw it. `clamped` says it was drawn smaller
 *  than asked, to stay under MAX_PAGE_PIXELS. */
export function drawPage(P: WrappedPdfiumModule, page: number, size: DrawSize, rotate = 0): DrawnPage | null {
  const pw = P.FPDF_GetPageWidthF(page), ph = P.FPDF_GetPageHeightF(page);
  if (!(pw > 0 && ph > 0)) return null;
  const turn = normaliseRotation(rotate);
  const [dw, dh] = turn === 90 || turn === 270 ? [ph, pw] : [pw, ph]; // as shown, after the turn
  let scale = size.ppi !== undefined ? size.ppi / 72 : size.max / Math.max(dw, dh);
  let clamped = false;
  if (dw * scale * dh * scale > MAX_PAGE_PIXELS) { scale = Math.sqrt(MAX_PAGE_PIXELS / (dw * dh)); clamped = true; }
  const round = clamped ? Math.floor : Math.round; // rounding up could pass the limit
  const w = Math.max(1, round(dw * scale)), h = Math.max(1, round(dh * scale));
  const bm = P.FPDFBitmap_CreateEx(w, h, BGRA, 0, 0);
  if (!bm) return null;
  try {
    P.FPDFBitmap_FillRect(bm, 0, 0, w, h, 0xffffffff);
    P.FPDF_RenderPageBitmap(bm, page, 0, 0, w, h, turn / 90, FPDF_ANNOT | FPDF_REVERSE_BYTE_ORDER);
    const stride = P.FPDFBitmap_GetStride(bm), at = P.FPDFBitmap_GetBuffer(bm);
    const mem = heap(P);
    let data: Uint8ClampedArray;
    if (stride === w * 4) data = new Uint8ClampedArray(mem.slice(at, at + w * h * 4).buffer);
    else {
      data = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) data.set(mem.subarray(at + y * stride, at + y * stride + w * 4), y * w * 4);
    }
    return { data, width: w, height: h, clamped };
  } finally {
    P.FPDFBitmap_Destroy(bm);
  }
}

export interface PageSize {
  /** Points as the page is shown, so already turned by its own /Rotate. */
  width: number; height: number;
  /** The page's own turn in degrees (0, 90, 180 or 270). */
  rotation: Rotation;
}

export type PdfInfo =
  | { status: 'ok'; pages: number; sizes: PageSize[]; signed: boolean; locked: boolean; encrypted: boolean }
  | { status: 'error'; refusal: 'password' | 'wrong-password' | 'damaged' };

/** Page count and every page's size. A signed or locked file is described, not refused: it can be
 *  shown, and the caller decides whether it may be changed. */
export function pdfInfo(P: WrappedPdfiumModule, bytes: Uint8Array, password = ''): PdfInfo {
  const opened = openPdf(P, bytes, password);
  if ('refusal' in opened) return { status: 'error', refusal: opened.refusal };
  const pdf = opened;
  try {
    const sizes: PageSize[] = [];
    for (let i = 0; i < pdf.pages; i++) {
      const page = P.FPDF_LoadPage(pdf.doc, i);
      if (!page) { sizes.push({ width: 0, height: 0, rotation: 0 }); continue; }
      sizes.push({ width: P.FPDF_GetPageWidthF(page), height: P.FPDF_GetPageHeightF(page), rotation: normaliseRotation(P.FPDFPage_GetRotation(page) * 90) });
      P.FPDF_ClosePage(page);
    }
    return { status: 'ok', pages: pdf.pages, sizes, signed: pdf.signed, locked: pdf.locked, encrypted: pdf.encrypted };
  } finally {
    pdf.close();
  }
}

/** Draws the chosen pages (all of them for null) one at a time, handing each to `each` before the next is drawn. A page
 *  that cannot be drawn is reported as null, and the rest carry on. */
export async function drawPages(
  P: WrappedPdfiumModule, bytes: Uint8Array, password: string, pages: (number | PageSel)[] | null, size: DrawSize,
  each: (sel: Required<PageSel>, image: DrawnPage | null, total: number) => void | Promise<void>,
  options: { refuseLocked?: boolean } = {},
): Promise<{ status: 'ok'; total: number } | { status: 'error'; refusal: PdfRefusal }> {
  const opened = openPdf(P, bytes, password);
  if ('refusal' in opened) return { status: 'error', refusal: opened.refusal };
  const pdf = opened;
  try {
    if (options.refuseLocked && pdf.locked) return { status: 'error', refusal: 'locked' };
    for (const want of pages ?? Array.from({ length: pdf.pages }, (_, i) => i)) {
      const sel = typeof want === 'number' ? { page: want, rotate: 0 } : { page: want.page, rotate: want.rotate ?? 0 };
      let image: DrawnPage | null = null;
      if (Number.isInteger(sel.page) && sel.page >= 0 && sel.page < pdf.pages) {
        const page = P.FPDF_LoadPage(pdf.doc, sel.page);
        if (page) {
          try { image = drawPage(P, page, size, sel.rotate); } finally { P.FPDF_ClosePage(page); }
        }
      }
      await each(sel, image, pdf.pages);
    }
    return { status: 'ok', total: pdf.pages };
  } finally {
    pdf.close();
  }
}

export interface Thumbnail { page: number; width: number; height: number; png: Uint8Array | null }

/** Thumbnails as PNG, each handed over as soon as it is drawn so the screen can fill in as they
 *  arrive. `pages` counts from 0. About 3 ms a page at 300 px on a laptop. */
export function renderThumbnails(
  P: WrappedPdfiumModule, bytes: Uint8Array, password: string, pages: (number | PageSel)[], max: number,
  each: (t: Thumbnail) => void | Promise<void>,
) {
  return drawPages(P, bytes, password, pages, { max }, (sel, img) =>
    each(img ? { page: sel.page, width: img.width, height: img.height, png: encodePngRgb(img.data, img.width, img.height) }
             : { page: sel.page, width: 0, height: 0, png: null }));
}

/** Page 1 of a PDF as a small PNG, for the before and after in the app. Null when it will not open. */
export async function renderFirstPage(P: WrappedPdfiumModule, bytes: Uint8Array, password: string, max: number): Promise<Uint8Array | null> {
  let png: Uint8Array | null = null;
  const r = await renderThumbnails(P, bytes, password, [0], max, (t) => { png = t.png; });
  return r.status === 'ok' ? png : null;
}
