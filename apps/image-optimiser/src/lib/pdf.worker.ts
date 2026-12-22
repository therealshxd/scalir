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
import { addPassword, removePassword, type ProtectResult } from '../pdf/protect';
import { scanDetails, stripDetails, type DetailScan, type DetailsRefusal, type StripResult } from '../pdf/details';
import { applyRedactions, findWords, redactToPictures, type FindResult, type Mark, type PicturesResult, type RedactResult } from '../pdf/redact';
import { verifyAreas, verifyRedactions, type AreaCheck, type VerifyResult } from '../pdf/verify';
import type { PdfRefusal } from '../pdf/guard';

export type PdfWorkerRequest =
  | { id: number; kind: 'compress'; name: string; bytes: Uint8Array; goal: PdfGoalId; password?: string }
  | { id: number; kind: 'preview'; bytes: Uint8Array; password?: string; max: number }
  // Protect and clean. Every one of these takes the file's bytes and returns a result that says
  // either what was done or why not; nothing is sent anywhere.
  | { id: number; kind: 'password-add'; bytes: Uint8Array; password: string; breakSignature?: boolean }
  | { id: number; kind: 'password-remove'; bytes: Uint8Array; password: string }
  | { id: number; kind: 'details-scan'; bytes: Uint8Array; password?: string }
  | { id: number; kind: 'details-strip'; bytes: Uint8Array; choices: string[]; password?: string }
  | { id: number; kind: 'redact-find'; bytes: Uint8Array; words: string[]; matchCase?: boolean; wholeWords?: boolean; password?: string }
  | { id: number; kind: 'redact-apply'; bytes: Uint8Array; marks: Mark[]; words: string[]; password?: string; removeSignatures?: boolean }
  | { id: number; kind: 'redact-verify'; bytes: Uint8Array; words: string[]; areas?: { page: number; rect: [number, number, number, number] }[]; password?: string }
  | { id: number; kind: 'redact-pictures'; bytes: Uint8Array; marks: Mark[]; words: string[]; dpi?: number; quality?: number; password?: string; removeSignatures?: boolean };

export type PdfWorkerResponse =
  | { id: number; kind: 'compress'; result: PdfResult }
  | { id: number; kind: 'preview'; png: Uint8Array | null }
  | { id: number; kind: 'password-add' | 'password-remove'; result: ProtectResult }
  | { id: number; kind: 'details-scan'; result: DetailScan | { ok: false; refusal: DetailsRefusal } }
  | { id: number; kind: 'details-strip'; result: StripResult }
  | { id: number; kind: 'redact-find'; result: FindResult }
  | { id: number; kind: 'redact-apply'; result: RedactResult }
  | { id: number; kind: 'redact-verify'; result: VerifyResult; areas: AreaCheck[] | { refusal: PdfRefusal } | null }
  | { id: number; kind: 'redact-pictures'; result: PicturesResult }
  /** The work threw. The file is as it was; the caller shows its own "try again". */
  | { id: number; kind: 'failed'; for: PdfWorkerRequest['kind'] };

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
  if (m.kind !== 'compress') {
    try {
      const P = await pdfium();
      switch (m.kind) {
        case 'password-add': {
          const result = await addPassword(P, m.bytes, { password: m.password, breakSignature: m.breakSignature });
          return post({ id: m.id, kind: m.kind, result }, result.ok ? [result.bytes.buffer] : []);
        }
        case 'password-remove': {
          const result = await removePassword(P, m.bytes, m.password);
          return post({ id: m.id, kind: m.kind, result }, result.ok ? [result.bytes.buffer] : []);
        }
        case 'details-scan':
          return post({ id: m.id, kind: m.kind, result: await scanDetails(P, m.bytes, { password: m.password }) });
        case 'details-strip': {
          const result = await stripDetails(P, m.bytes, m.choices, { password: m.password });
          return post({ id: m.id, kind: m.kind, result }, result.ok ? [result.bytes.buffer] : []);
        }
        case 'redact-find':
          return post({ id: m.id, kind: m.kind, result: findWords(P, m.bytes, m.words, { matchCase: m.matchCase, wholeWords: m.wholeWords, password: m.password }) });
        case 'redact-apply': {
          const result = await applyRedactions(P, m.bytes, m.marks, { words: m.words, password: m.password, removeSignatures: m.removeSignatures });
          return post({ id: m.id, kind: m.kind, result }, result.ok ? [result.bytes.buffer] : []);
        }
        case 'redact-verify': {
          const result = await verifyRedactions(P, m.bytes, m.words, { password: m.password });
          const areas = m.areas ? verifyAreas(P, m.bytes, m.areas, { password: m.password }) : null;
          return post({ id: m.id, kind: m.kind, result, areas });
        }
        case 'redact-pictures': {
          const d = await deps();
          const result = await redactToPictures(P, m.bytes, m.marks, { words: m.words, dpi: m.dpi, quality: m.quality, password: m.password, removeSignatures: m.removeSignatures }, d);
          return post({ id: m.id, kind: m.kind, result }, result.ok ? [result.bytes.buffer] : []);
        }
      }
    } catch (err) {
      console.error('PDF work failed', err);
      return post({ id: m.id, kind: 'failed', for: m.kind });
    }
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
