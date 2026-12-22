/// <reference lib="webworker" />
// The PDF tool's worker: PDFium, pdf-lib and the JPEG encoder load here, the first time a PDF is
// opened, so the image tool never downloads them. One PDF job at a time: a big PDF needs several
// times its own size in memory. What it does with each message is in ../pdf/dispatch.ts.
import { init, type WrappedPdfiumModule } from '@embedpdf/pdfium';
import pdfiumWasm from '@embedpdf/pdfium/pdfium.wasm?url';
import { encode as encodeJpeg } from '@jsquash/jpeg';
import resizeImage from '@jsquash/resize';
import type { ImageDataLike } from '../core/types';
import { handlePdfRequest, type PdfEngine, type PdfWorkerRequest } from '../pdf/dispatch';

export type { PdfWorkerRequest, PdfWorkerResponse } from '../pdf/dispatch';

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

const jpeg = (image: ImageDataLike, quality: number, grey: boolean) =>
  encodeJpeg(image as unknown as ImageData, { quality, color_space: grey ? 1 : 3, progressive: true });

const deps: PdfEngine = {
  pdfium,
  encodeJpeg: async (image, quality, grey) => new Uint8Array(await jpeg(image, quality, grey)),
  // PNG and WebP are the image tool's own encoders. WebP's decoder is left out, as in the image tool.
  encodePageImage: async (format, image, quality) => {
    if (format === 'jpeg') return new Uint8Array(await encodeJpeg(image as unknown as ImageData, { quality }));
    if (format === 'png') return new Uint8Array(await (await import('@jsquash/png/encode.js')).default(image as unknown as ImageData));
    return new Uint8Array(await (await import('@jsquash/webp/encode.js')).default(image as unknown as ImageData, { quality }));
  },
  // The image tool's resize (Lanczos), without the rest of its codecs.
  resize: async (image, width, height) =>
    (await resizeImage(image as unknown as ImageData, { width, height, method: 'lanczos3' })) as unknown as ImageDataLike,
};

self.onmessage = (e: MessageEvent<PdfWorkerRequest>) =>
  handlePdfRequest(e.data, (msg, transfer = []) => (self as DedicatedWorkerGlobalScope).postMessage(msg, transfer), deps);
