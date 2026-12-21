import type { WrappedPdfiumModule } from '@embedpdf/pdfium';

/** PDFium's memory as bytes. Read it afresh each time: it is replaced when the memory grows. The
 *  package's types leave it out, though Emscripten exports it. */
export const heap = (P: WrappedPdfiumModule): Uint8Array => (P.pdfium as unknown as { HEAPU8: Uint8Array }).HEAPU8;
