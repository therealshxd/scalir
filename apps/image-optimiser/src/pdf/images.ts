// PDF pages as pictures: JPG, PNG or WebP, at a chosen pixels per inch or longest side. Each page is
// drawn, encoded and handed over before the next is drawn, so a long file never holds more than one
// page picture in memory. The encoders are the image tool's own, given in by the caller so the PDF
// worker loads only the ones it needs.
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import type { ImageDataLike } from '../core/types';
import type { PdfRefusal } from './guard';
import { drawPages, type DrawSize, type PageSel } from './render';

export type PageImageFormat = 'jpeg' | 'png' | 'webp';

export const PAGE_IMAGE_TYPES: Record<PageImageFormat, { ext: string; mime: string }> = {
  jpeg: { ext: 'jpg', mime: 'image/jpeg' },
  png: { ext: 'png', mime: 'image/png' },
  webp: { ext: 'webp', mime: 'image/webp' },
};

export interface PageImageEncoder {
  /** `quality` is 1 to 100; PNG is lossless and ignores it. */
  (format: PageImageFormat, image: ImageDataLike, quality: number): Promise<Uint8Array>;
}

export interface PageImageOptions {
  format: PageImageFormat;
  /** Pixels per inch (a page is 72 points to the inch). 150 when neither size is given. */
  ppi?: number;
  /** Or: the longest side in pixels. */
  longestSide?: number;
  /** 1 to 100, for JPG and WebP. 85 when not given. */
  quality?: number;
  /** Pages to draw, counting from 0, each with an optional extra turn. All pages when not given. */
  pages?: (number | PageSel)[];
  password?: string;
}

export interface PageImage {
  /** `name-page-001.jpg`: the page's number in the whole file, so a chosen few keep their own numbers. */
  name: string; bytes: Uint8Array; type: string;
  page: number; width: number; height: number;
  /** Drawn smaller than asked, to stay within what a device can hold. */
  clamped: boolean;
}

export type PageImagesResult =
  | { status: 'ok'; count: number; failed: number[]; files: PageImage[] }
  | { status: 'error'; refusal: PdfRefusal };

export const DEFAULT_PPI = 150;
export const MAX_LONGEST_SIDE = 12_000;

/** `report.pdf` and page 3 of 42 give `report-page-003.jpg`. Three digits, or more when the file has them. */
export function pageImageName(fileName: string, page: number, total: number, format: PageImageFormat): string {
  const base = fileName.replace(/\.pdf$/i, '') || 'document';
  return `${base}-page-${String(page + 1).padStart(Math.max(3, String(total).length), '0')}.${PAGE_IMAGE_TYPES[format].ext}`;
}

/** Draws the pages and encodes each. Give `each` to receive pictures as they are made (then the
 *  result's `files` is empty, so nothing piles up); without it they are all returned.
 *  A locked file is refused, as taking its pages out is a use its author closed. */
export async function pdfToImages(
  P: WrappedPdfiumModule, fileName: string, bytes: Uint8Array, opts: PageImageOptions, encode: PageImageEncoder,
  each?: (image: PageImage, done: number, of: number) => void | Promise<void>,
): Promise<PageImagesResult> {
  const size: DrawSize = opts.longestSide
    ? { max: Math.min(MAX_LONGEST_SIDE, Math.max(1, Math.round(opts.longestSide))) }
    : { ppi: Math.min(1200, Math.max(1, opts.ppi ?? DEFAULT_PPI)) };
  const quality = Math.min(100, Math.max(1, Math.round(opts.quality ?? 85)));
  const files: PageImage[] = [];
  const failed: number[] = [];
  let count = 0;
  const list = opts.pages ?? null;
  const r = await drawPages(P, bytes, opts.password ?? '', list, size, async (sel, img, total) => {
    if (!img) { failed.push(sel.page); return; }
    const out: PageImage = {
      name: pageImageName(fileName, sel.page, total, opts.format),
      bytes: await encode(opts.format, img, quality), type: PAGE_IMAGE_TYPES[opts.format].mime,
      page: sel.page, width: img.width, height: img.height, clamped: img.clamped,
    };
    count++;
    if (each) await each(out, count, list ? list.length : total); else files.push(out);
  }, { refuseLocked: true });
  if (r.status === 'error') return { status: 'error', refusal: r.refusal };
  return { status: 'ok', count, failed, files };
}
