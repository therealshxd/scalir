// What the PDF worker does with each message. Kept apart from the worker's own file (which loads the
// WASM through the bundler) so the tests can run exactly this code in Node with real PDFium.
//
// Long jobs answer more than once: a 'thumbs' request sends one 'thumb' per page as it is drawn and
// then one 'thumbs' to say it is finished, and 'build-many' and 'images' work the same way. The
// finished message of a request is always the one with the request's own kind.
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import type { ImageDataLike } from '../core/types';
import { compressPdf, type PdfGoalId, type PdfResult } from './compress';
import { pdfToImages, type PageImage, type PageImageEncoder, type PageImageOptions } from './images';
import { buildPdf, buildPdfs, type BuildOptions, type BuildResult, type PageRef, type SourceFile } from './organise';
import { pdfInfo, renderFirstPage, renderThumbnails, type PageSel, type PdfInfo, type Thumbnail } from './render';
import type { PdfRefusal } from './open';

export type PdfWorkerRequest =
  | { id: number; kind: 'compress'; name: string; bytes: Uint8Array; goal: PdfGoalId; password?: string }
  | { id: number; kind: 'preview'; bytes: Uint8Array; password?: string; max: number }
  /** Page count, every page's size, and whether the file is signed or locked. Never refuses a file
   *  that can be shown; a password or damaged file comes back as an error. */
  | { id: number; kind: 'info'; bytes: Uint8Array; password?: string }
  /** Thumbnails of `pages` (from 0), each at most `max` pixels on its longest side. */
  | { id: number; kind: 'thumbs'; bytes: Uint8Array; password?: string; pages: (number | PageSel)[]; max: number }
  /** One new PDF from page references into `sources`: merge, reorder, rotate, delete, extract. */
  | { id: number; kind: 'build'; sources: SourceFile[]; refs: PageRef[]; options?: BuildOptions }
  /** Several new PDFs, one per output, for splitting. */
  | { id: number; kind: 'build-many'; sources: SourceFile[]; outputs: { name: string; refs: PageRef[] }[]; options?: BuildOptions }
  /** Pages as pictures. */
  | { id: number; kind: 'images'; name: string; bytes: Uint8Array; options: PageImageOptions };

export type PdfWorkerResponse =
  | { id: number; kind: 'compress'; result: PdfResult }
  | { id: number; kind: 'preview'; png: Uint8Array | null }
  | { id: number; kind: 'info'; info: PdfInfo }
  | { id: number; kind: 'thumb'; thumb: Thumbnail }
  | { id: number; kind: 'thumbs'; result: { status: 'ok'; total: number } | { status: 'error'; refusal: PdfRefusal } }
  | { id: number; kind: 'build'; result: BuildResult }
  | { id: number; kind: 'built'; index: number; name: string; result: BuildResult }
  | { id: number; kind: 'build-many'; count: number }
  | { id: number; kind: 'image'; image: PageImage; done: number; of: number }
  | { id: number; kind: 'images'; result: { status: 'ok'; count: number; failed: number[] } | { status: 'error'; refusal: PdfRefusal } };

export interface PdfEngine {
  pdfium(): Promise<WrappedPdfiumModule>;
  encodeJpeg(image: ImageDataLike, quality: number, grey: boolean): Promise<Uint8Array>;
  /** Only the encoders for pictures of pages: loaded the first time they are needed. */
  encodePageImage: PageImageEncoder;
  resize(image: ImageDataLike, width: number, height: number): Promise<ImageDataLike>;
}

export type Post = (msg: PdfWorkerResponse, transfer?: Transferable[]) => void;

const buffersOf = (r: BuildResult): Transferable[] => (r.status === 'ok' ? [r.bytes.buffer] : []);

export async function handlePdfRequest(m: PdfWorkerRequest, post: Post, engine: PdfEngine): Promise<void> {
  if (m.kind === 'preview') {
    let png: Uint8Array | null = null;
    try { png = await renderFirstPage(await engine.pdfium(), m.bytes, m.password ?? '', m.max); } catch { png = null; }
    post({ id: m.id, kind: 'preview', png }, png ? [png.buffer] : []);
    return;
  }

  if (m.kind === 'info') {
    let info: PdfInfo;
    try { info = pdfInfo(await engine.pdfium(), m.bytes, m.password ?? ''); } catch { info = { status: 'error', refusal: 'damaged' }; }
    post({ id: m.id, kind: 'info', info });
    return;
  }

  if (m.kind === 'thumbs') {
    let result: Extract<PdfWorkerResponse, { kind: 'thumbs' }>['result'];
    try {
      result = await renderThumbnails(await engine.pdfium(), m.bytes, m.password ?? '', m.pages, m.max, (thumb) =>
        post({ id: m.id, kind: 'thumb', thumb }, thumb.png ? [thumb.png.buffer] : []));
    } catch (err) {
      console.error('Thumbnails failed', err);
      result = { status: 'error', refusal: 'damaged' };
    }
    post({ id: m.id, kind: 'thumbs', result });
    return;
  }

  if (m.kind === 'build') {
    let result: BuildResult;
    try { result = await buildPdf(await engine.pdfium(), m.sources, m.refs, m.options); } catch (err) {
      console.error('Building a PDF failed', err);
      result = { status: 'error', error: 'failed', message: 'Something went wrong making the file. Try it again, or try another copy of the file.' };
    }
    post({ id: m.id, kind: 'build', result }, buffersOf(result));
    return;
  }

  if (m.kind === 'build-many') {
    const P = await engine.pdfium();
    // Each file is sent as soon as it is made, so only one is held at a time.
    const done = await buildPdfs(P, m.sources, m.outputs, m.options, (name, result, index) =>
      post({ id: m.id, kind: 'built', index, name, result }, buffersOf(result)));
    post({ id: m.id, kind: 'build-many', count: done.length });
    return;
  }

  if (m.kind === 'images') {
    let result: Extract<PdfWorkerResponse, { kind: 'images' }>['result'];
    try {
      const r = await pdfToImages(await engine.pdfium(), m.name, m.bytes, m.options, engine.encodePageImage, (image, done, of) =>
        post({ id: m.id, kind: 'image', image, done, of }, [image.bytes.buffer]));
      result = r.status === 'ok' ? { status: 'ok', count: r.count, failed: r.failed } : r;
    } catch (err) {
      console.error('Page pictures failed', err);
      result = { status: 'error', refusal: 'damaged' };
    }
    post({ id: m.id, kind: 'images', result });
    return;
  }

  let result: PdfResult;
  try {
    result = await compressPdf(m.name, m.bytes, { goal: m.goal, password: m.password },
      { pdfium: await engine.pdfium(), encodeJpeg: engine.encodeJpeg, resize: engine.resize });
  } catch (err) {
    result = {
      name: m.name, outName: m.name, status: 'error', action: '', resized: false, compressed: false, converted: false,
      origDims: [0, 0], newDims: [0, 0], origBytes: m.bytes.length, newBytes: 0, outType: 'application/pdf',
      message: 'Something went wrong reading this PDF. Try it again, or try another copy of the file.',
      refusal: undefined,
    };
    console.error('PDF failed', err);
  }
  // The kept original is the caller's own buffer: copy it rather than move it.
  const transfer = result.outBytes && result.action !== 'kept' ? [result.outBytes.buffer] : [];
  post({ id: m.id, kind: 'compress', result }, transfer);
}
