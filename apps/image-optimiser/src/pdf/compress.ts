// Compress a PDF on the device. PDFium (the engine in Chrome) reads the file: where each picture
// is shown and at what size, and its pixels in whatever colour space it uses. Each picture is then
// shrunk to what its purpose needs and saved as a JPEG with our own encoder, and @cantoo/pdf-lib
// writes the new stream in place of the old one. Rewriting in place keeps transparency masks,
// pictures shared between pages and everything else in the file as it was. PDFium's own "replace
// the picture" call is not used: it drops transparency.
//
// Text, fonts and vector drawings are never changed, so text stays sharp, selectable and
// searchable. A file that would not get worthwhile smaller comes back unchanged, never bigger.
// Signed files, files locked by their author and files that cannot be read are refused with a
// reason. A file opened with a password is saved with the same password.
import { PDFDocument, PDFName, PDFRawStream, PDFArray, PDFNumber, decodePDFRawStream } from '@cantoo/pdf-lib';
import { zlibSync } from 'fflate';
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import { heap } from './heap';
import type { ImageDataLike, OptimiseResult } from '../core/types';

import { pdfGoalById, PDF_GOALS, type PdfGoalId } from './goals';

export { PDF_GOALS, pdfGoalById, type PdfGoalId };

/** Why a file was left alone. The app offers a password box for 'password'. */
export type PdfRefusal = 'password' | 'wrong-password' | 'locked' | 'signed' | 'damaged';

export type PdfResult = OptimiseResult & { refusal?: PdfRefusal; pictures?: number; pages?: number };

export interface PdfDeps {
  pdfium: WrappedPdfiumModule;
  /** JPEG at the given quality; grey pictures as one channel. */
  encodeJpeg(image: ImageDataLike, quality: number, grey: boolean): Promise<Uint8Array>;
  resize(image: ImageDataLike, width: number, height: number): Promise<ImageDataLike>;
}

export interface PdfOptions { goal: PdfGoalId; password?: string }

const MESSAGES: Record<PdfRefusal, string> = {
  password: 'This PDF needs its password to open.',
  'wrong-password': 'That password did not open this PDF.',
  locked: 'Its author locked this PDF against changes, so Scalir leaves it as it is.',
  signed: 'This PDF is signed. Any change would break the signature, so Scalir leaves it as it is.',
  damaged: 'This file is damaged or is not a PDF.',
};

// Smaller pictures than this are left alone: the saving is not worth any loss.
const MIN_PICTURE_BYTES = 20_000;
// A new picture must save at least this share, or the original stays.
const WORTHWHILE = 0.9;
// Packing small objects together saves a little, but the writer gets very slow on files with many
// objects (a 276-page guide took 29 s instead of 5), so only smaller files are packed.
const PACK_LIMIT = 20_000;

// PDFium's permission bits (PDF 1.7, table 22) that a password-only file has: print, change,
// copy, comment, fill in, accessibility, assemble, print well.
const ALL_PERMISSIONS = 4 | 8 | 16 | 32 | 256 | 512 | 1024 | 2048;

const FPDF_ERR_PASSWORD = 4;
const OBJ_IMAGE = 3;
const OBJ_FORM = 5;
const BITMAP_GREY = 1;

const toPdfName = (name: string) => (/\.pdf$/i.test(name) ? name : `${name}.pdf`);

function base(name: string, bytes: Uint8Array): PdfResult {
  return {
    name, outName: toPdfName(name), status: 'ok', action: '', resized: false, compressed: false,
    converted: false, origDims: [0, 0], newDims: [0, 0], origBytes: bytes.length, newBytes: 0,
    outType: 'application/pdf', message: '',
  };
}

const refuse = (r: PdfResult, why: PdfRefusal): PdfResult => ({ ...r, status: 'error', refusal: why, message: MESSAGES[why] });

/** The original, unchanged, with a reason that the UI shows. */
const keep = (r: PdfResult, bytes: Uint8Array, message: string): PdfResult => ({
  ...r, action: 'kept', outBytes: bytes, newBytes: bytes.length, message,
});

async function digest(bytes: Uint8Array): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource));
  let s = '';
  for (const b of h) s += b.toString(16).padStart(2, '0');
  return s;
}

/** The picture objects of one page, through form XObjects, as paths of object indexes. */
function pictureObjects(P: WrappedPdfiumModule, page: number): { path: number[]; obj: number; forms: number[] }[] {
  const out: { path: number[]; obj: number; forms: number[] }[] = [];
  const walk = (count: number, get: (k: number) => number, path: number[], forms: number[]) => {
    for (let k = 0; k < count; k++) {
      const o = get(k);
      const type = P.FPDFPageObj_GetType(o);
      if (type === OBJ_IMAGE) out.push({ path: [...path, k], obj: o, forms });
      else if (type === OBJ_FORM) walk(P.FPDFFormObj_CountObjects(o), (j) => P.FPDFFormObj_GetObject(o, j), [...path, k], [...forms, o]);
    }
  };
  walk(P.FPDFPage_CountObjects(page), (k) => P.FPDFPage_GetObject(page, k), [], []);
  return out;
}

/**
 * The longest side the picture is shown at on the page, in inches. A picture inside form XObjects
 * has its bounds in the innermost form's space, so each form's matrix is applied, innermost first.
 * 0 when PDFium cannot tell, and the caller then leaves the picture alone.
 */
function shownInches(P: WrappedPdfiumModule, obj: number, forms: number[]): number {
  const M = P.pdfium;
  const p = M.wasmExports.malloc(24);
  try {
    if (!P.FPDFPageObj_GetBounds(obj, p, p + 4, p + 8, p + 12)) return 0;
    const [l, b, r, t] = [0, 4, 8, 12].map((o) => M.getValue(p + o, 'float'));
    let corners: [number, number][] = [[l, b], [r, b], [l, t], [r, t]];
    for (const form of [...forms].reverse()) {
      if (!P.FPDFPageObj_GetMatrix(form, p)) return 0;
      const [a, mb, c, d, e, f] = [0, 4, 8, 12, 16, 20].map((o) => M.getValue(p + o, 'float'));
      corners = corners.map(([x, y]) => [a * x + c * y + e, mb * x + d * y + f]);
    }
    const xs = corners.map((q) => q[0]), ys = corners.map((q) => q[1]);
    const inches = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 72;
    return Number.isFinite(inches) ? inches : 0;
  } finally {
    M.wasmExports.free(p);
  }
}

/** True when a colour space is for print: CMYK (by name, or ICC with four channels), spot colours,
 *  or an indexed or pattern space built on one. */
function isPrintColour(pdf: PDFDocument, space: unknown, depth = 0): boolean {
  if (depth > 4 || space == null) return false;
  const v = pdf.context.lookup(space as never);
  if (v instanceof PDFName) return /CMYK|DeviceN|Separation/.test(v.toString());
  if (v instanceof PDFArray) {
    const kind = v.get(0)?.toString() ?? '';
    if (/DeviceN|Separation|CMYK/.test(kind)) return true;
    if (kind === '/ICCBased') {
      const stream = pdf.context.lookup(v.get(1));
      const n = stream instanceof PDFRawStream ? stream.dict.get(PDFName.of('N'))?.toString() : undefined;
      return n === '4';
    }
    if (kind === '/Indexed' || kind === '/Pattern') return isPrintColour(pdf, v.get(1), depth + 1);
  }
  return false;
}

function rawPicture(P: WrappedPdfiumModule, obj: number): Uint8Array {
  const M = P.pdfium;
  const n = P.FPDFImageObj_GetImageDataRaw(obj, 0, 0);
  if (n <= 0) return new Uint8Array(0);
  const p = M.wasmExports.malloc(n);
  try {
    P.FPDFImageObj_GetImageDataRaw(obj, p, n);
    return heap(P).slice(p, p + n);
  } finally {
    M.wasmExports.free(p);
  }
}

/** The picture's pixels as RGBA, whatever its colour space (CMYK, indexed, ICC, JPEG 2000, JBIG2). */
function picturePixels(P: WrappedPdfiumModule, obj: number): { image: ImageDataLike; grey: boolean } | null {
  const M = P.pdfium;
  const bm = P.FPDFImageObj_GetBitmap(obj);
  if (!bm) return null;
  try {
    const w = P.FPDFBitmap_GetWidth(bm), h = P.FPDFBitmap_GetHeight(bm);
    const stride = P.FPDFBitmap_GetStride(bm), format = P.FPDFBitmap_GetFormat(bm);
    const at = P.FPDFBitmap_GetBuffer(bm);
    const px = format === BITMAP_GREY ? 1 : format === 2 ? 3 : 4;
    const src = heap(P).subarray(at, at + stride * h);
    const data = new Uint8ClampedArray(w * h * 4);
    let grey = format === BITMAP_GREY;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * stride + x * px, o = (y * w + x) * 4;
        if (px === 1) data[o] = data[o + 1] = data[o + 2] = src[i];
        else { data[o] = src[i + 2]; data[o + 1] = src[i + 1]; data[o + 2] = src[i]; }
        data[o + 3] = 255;
      }
    }
    return { image: { data, width: w, height: h }, grey };
  } finally {
    P.FPDFBitmap_Destroy(bm);
  }
}

/** Few colours: a screenshot, chart or logo, which JPEG would blur. Sampled, so it stays quick. */
function isGraphic(image: ImageDataLike, grey: boolean): boolean {
  const seen = new Set<number>();
  const limit = grey ? 16 : 512;
  const d = image.data;
  for (let i = 0; i < d.length; i += 4 * 7) {
    seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    if (seen.size >= limit) return false;
  }
  return true;
}

interface Placement { inches: number; page: number; path: number[] }

export async function compressPdf(name: string, bytes: Uint8Array, opts: PdfOptions, deps: PdfDeps): Promise<PdfResult> {
  const P = deps.pdfium;
  const M = P.pdfium;
  const goal = pdfGoalById(opts.goal) ?? PDF_GOALS[0];
  const r = base(name, bytes);
  const password = opts.password ?? '';

  // ---- 1. Open with PDFium and check it may be changed ----
  const buf = M.wasmExports.malloc(Math.max(1, bytes.length));
  heap(P).set(bytes, buf);
  const doc = P.FPDF_LoadMemDocument(buf, bytes.length, password);
  if (!doc) {
    M.wasmExports.free(buf);
    if (P.FPDF_GetLastError() === FPDF_ERR_PASSWORD) return refuse(r, password ? 'wrong-password' : 'password');
    return refuse(r, 'damaged');
  }

  try {
    const pages = P.FPDF_GetPageCount(doc);
    r.pages = pages;
    if (P.FPDF_GetSignatureCount(doc) > 0) return refuse(r, 'signed');
    const encrypted = P.FPDF_GetSecurityHandlerRevision(doc) > 0;
    // An encrypted file that opens without a password is restricted by its owner; so is one whose
    // password gives less than every permission. Saving it would need the owner's password.
    if (encrypted && (!password || ((P.FPDF_GetDocPermissions(doc) >>> 0) & ALL_PERMISSIONS) !== ALL_PERMISSIONS)) {
      return refuse(r, 'locked');
    }

    // ---- 2. Where each picture is shown: the largest placement decides how many pixels it needs ----
    const placements = new Map<string, Placement>();
    let pictures = 0;
    for (let i = 0; i < pages; i++) {
      const page = P.FPDF_LoadPage(doc, i);
      if (!page) continue;
      try {
        for (const { path, obj, forms } of pictureObjects(P, page)) {
          pictures++;
          const key = await digest(rawPicture(P, obj));
          const inches = shownInches(P, obj, forms);
          const had = placements.get(key);
          // Any placement whose size cannot be read makes the picture's size unknown (NaN): it is kept.
          const size = inches > 0 ? inches : NaN;
          if (!had) placements.set(key, { inches: size, page: i, path });
          else had.inches = Number.isNaN(had.inches) || Number.isNaN(size) ? NaN : Math.max(had.inches, size);
        }
      } finally {
        P.FPDF_ClosePage(page);
      }
    }
    r.pictures = pictures;

    // ---- 3. Rewrite each picture stream in place ----
    let pdf: PDFDocument;
    try {
      pdf = await PDFDocument.load(bytes, { password: password || undefined, updateMetadata: false });
    } catch {
      return refuse(r, 'damaged');
    }
    const ctx = pdf.context;
    let replaced = 0;

    const pixelsAt = (p: Placement) => {
      const page = P.FPDF_LoadPage(doc, p.page);
      try {
        let o = P.FPDFPage_GetObject(page, p.path[0]);
        for (const k of p.path.slice(1)) o = P.FPDFFormObj_GetObject(o, k);
        return picturePixels(P, o);
      } finally {
        P.FPDF_ClosePage(page);
      }
    };

    for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
      if (!(obj instanceof PDFRawStream)) continue;
      const d = obj.dict;
      if (d.get(PDFName.of('Subtype'))?.toString() !== '/Image') continue;
      if (obj.contents.length < MIN_PICTURE_BYTES) continue;
      const filter = d.get(PDFName.of('Filter'))?.toString() ?? '';
      // Black and white pictures (scans, faxes) are already stored compactly.
      if (/JBIG2|CCITT/.test(filter)) continue;
      // JPEG 2000 may carry its own transparency (SMaskInData), which a JPEG cannot.
      if (/JPX/.test(filter) || d.get(PDFName.of('SMaskInData'))) continue;
      if (d.get(PDFName.of('ImageMask'))?.toString() === 'true') continue;
      if (d.get(PDFName.of('BitsPerComponent'))?.toString() === '1') continue;
      // A colour-key mask names exact colours, which JPEG would not keep.
      if (d.get(PDFName.of('Mask')) instanceof PDFArray) continue;
      if (goal.keepPrintColours && isPrintColour(pdf, d.get(PDFName.of('ColorSpace')))) continue;

      const placed = placements.get(await digest(obj.contents));
      if (!placed) continue; // a mask, or not shown on any page
      // No readable size on the page: leave it rather than guess (it would shrink to nothing).
      if (!(placed.inches > 0)) continue;
      const px = pixelsAt(placed);
      if (!px) continue;
      const { image, grey } = px;
      const want = Math.max(16, Math.ceil(placed.inches * goal.ppi));
      const scale = Math.min(1, want / Math.max(image.width, image.height));
      if (/Flate|LZW/.test(filter) && isGraphic(image, grey) && scale > 0.5) continue;
      const w = Math.max(1, Math.round(image.width * scale)), h = Math.max(1, Math.round(image.height * scale));
      const sized = scale < 0.98 ? await deps.resize(image, w, h) : image;
      const jpeg = await deps.encodeJpeg(sized, goal.quality, grey);
      if (jpeg.length > obj.contents.length * WORTHWHILE) continue;

      const dict = ctx.obj({
        Type: 'XObject', Subtype: 'Image', Width: sized.width, Height: sized.height,
        ColorSpace: grey ? 'DeviceGray' : 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode', Length: jpeg.length,
      });
      for (const k of ['SMask', 'Mask', 'Interpolate', 'Intent', 'OC', 'Metadata', 'Alt']) {
        const v = d.get(PDFName.of(k));
        if (v) dict.set(PDFName.of(k), v);
      }
      ctx.assign(ref, PDFRawStream.of(dict, jpeg));
      replaced++;
    }

    // ---- 4. Squeeze the other compressed streams (page content, fonts) harder, without loss ----
    for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
      if (!(obj instanceof PDFRawStream)) continue;
      if (obj.dict.get(PDFName.of('Filter'))?.toString() !== '/FlateDecode') continue;
      if (obj.dict.get(PDFName.of('Subtype'))?.toString() === '/Image') continue;
      try {
        const z = zlibSync(decodePDFRawStream(obj).decode(), { level: 9 });
        if (z.length >= obj.contents.length) continue;
        const dict = obj.dict.clone(ctx);
        dict.delete(PDFName.of('DecodeParms'));
        dict.set(PDFName.of('Length'), PDFNumber.of(z.length));
        ctx.assign(ref, PDFRawStream.of(dict, z));
      } catch {
        // a stream pdf-lib cannot decode stays as it was
      }
    }

    // Every permission, as the original had (a file with fewer was refused above): pdf-lib denies
    // whatever is not named.
    if (encrypted) {
      pdf.encrypt({
        userPassword: password, ownerPassword: password, algorithm: 'AES-256',
        permissions: {
          printing: 'highResolution', modifying: true, copying: true, annotating: true,
          fillingForms: true, contentAccessibility: true, documentAssembly: true,
        },
      });
    }
    const objects = ctx.enumerateIndirectObjects().length;
    const out = await pdf.save({ useObjectStreams: objects <= PACK_LIMIT, updateFieldAppearances: false });

    if (out.length >= bytes.length * 0.98) {
      return keep(r, bytes, replaced ? 'Already about as small as it gets, so it is unchanged.' : 'No pictures to shrink, so it is unchanged.');
    }
    return { ...r, action: 'compressed', compressed: true, outBytes: out, newBytes: out.length };
  } finally {
    P.FPDF_CloseDocument(doc);
    M.wasmExports.free(buf);
  }
}
