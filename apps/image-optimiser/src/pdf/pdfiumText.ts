// Small readers for PDFium's text calls, shared by the redaction tool and its check.
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';

/** A UTF-16 string from a PDFium call that is asked for its size first, then for the text. */
export function wideString(P: WrappedPdfiumModule, call: (buf: number, len: number) => number): string {
  const M = P.pdfium;
  const n = call(0, 0);
  if (n <= 2) return '';
  const buf = M.wasmExports.malloc(n + 2);
  try {
    call(buf, n);
    return M.UTF16ToString(buf);
  } finally {
    M.wasmExports.free(buf);
  }
}

/** The characters of a text page as code points, one for each of PDFium's character positions. */
export function pageCodePoints(P: WrappedPdfiumModule, textPage: number): number[] {
  const n = P.FPDFText_CountChars(textPage);
  const out = new Array<number>(Math.max(0, n));
  for (let i = 0; i < n; i++) out[i] = P.FPDFText_GetUnicode(textPage, i);
  return out;
}

/** A page's text as PDFium reads it. */
export function pageTextOf(P: WrappedPdfiumModule, textPage: number): string {
  let s = '';
  for (const c of pageCodePoints(P, textPage)) s += c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : ' ';
  return s;
}
