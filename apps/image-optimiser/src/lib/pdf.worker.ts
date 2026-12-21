/// <reference lib="webworker" />
// The PDF tool's worker: PDFium, pdf-lib and the JPEG encoder load here, the first time a PDF is
// opened, so the image tool never downloads them. One PDF at a time: a big PDF needs several times
// its own size in memory.
import { init, type WrappedPdfiumModule } from '@embedpdf/pdfium';
import pdfiumWasm from '@embedpdf/pdfium/pdfium.wasm?url';
import { encode as encodeJpeg } from '@jsquash/jpeg';
import resizeImage from '@jsquash/resize';
import type { ImageDataLike } from '../core/types';
import { compressPdf, type PdfGoalId, type PdfResult } from '../pdf/compress';
import { renderFirstPage } from '../pdf/render';

export type PdfWorkerRequest =
  | { id: number; kind: 'compress'; name: string; bytes: Uint8Array; goal: PdfGoalId; password?: string }
  | { id: number; kind: 'preview'; bytes: Uint8Array; password?: string; max: number };

export type PdfWorkerResponse =
  | { id: number; kind: 'compress'; result: PdfResult }
  | { id: number; kind: 'preview'; png: Uint8Array | null };

let engine: Promise<WrappedPdfiumModule> | null = null;
function pdfium(): Promise<WrappedPdfiumModule> {
  engine ??= (async () => {
    const wasmBinary = await (await fetch(pdfiumWasm)).arrayBuffer();
    const P = await init({ wasmBinary });
    P.PDFiumExt_Init();
    return P;
  })();
  return engine;
}

const deps = async () => ({
  pdfium: await pdfium(),
  encodeJpeg: async (image: ImageDataLike, quality: number, grey: boolean) =>
    new Uint8Array(await encodeJpeg(image as unknown as ImageData, { quality, color_space: grey ? 1 : 3, progressive: true })),
  // The image tool's resize (Lanczos), without the rest of its codecs.
  resize: async (image: ImageDataLike, width: number, height: number) =>
    (await resizeImage(image as unknown as ImageData, { width, height, method: 'lanczos3' })) as unknown as ImageDataLike,
});

self.onmessage = async (e: MessageEvent<PdfWorkerRequest>) => {
  const m = e.data;
  const post = (msg: PdfWorkerResponse, transfer: Transferable[] = []) => (self as DedicatedWorkerGlobalScope).postMessage(msg, transfer);
  if (m.kind === 'preview') {
    let png: Uint8Array | null = null;
    try { png = await renderFirstPage(await pdfium(), m.bytes, m.password ?? '', m.max); } catch { png = null; }
    post({ id: m.id, kind: 'preview', png }, png ? [png.buffer] : []);
    return;
  }
  let result: PdfResult;
  try {
    result = await compressPdf(m.name, m.bytes, { goal: m.goal, password: m.password }, await deps());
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
};
