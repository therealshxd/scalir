// Opening a PDF in PDFium and checking what may be done with it. Shared by the compressor, the page
// organiser, the thumbnails and the page-to-image tool, so one rule decides what is refused.
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import { heap } from './heap';

/** Why a file was left alone. The app offers a password box for 'password'. */
export type PdfRefusal = 'password' | 'wrong-password' | 'locked' | 'signed' | 'damaged';

export const REFUSAL_MESSAGES: Record<PdfRefusal, string> = {
  password: 'This PDF needs its password to open.',
  'wrong-password': 'That password did not open this PDF.',
  locked: 'Its author locked this PDF against changes, so Scalir leaves it as it is.',
  signed: 'This PDF is signed. Any change would break the signature, so Scalir leaves it as it is.',
  damaged: 'This file is damaged or is not a PDF.',
};

// PDFium's permission bits (PDF 1.7, table 22) that a password-only file has: print, change,
// copy, comment, fill in, accessibility, assemble, print well.
export const ALL_PERMISSIONS = 4 | 8 | 16 | 32 | 256 | 512 | 1024 | 2048;

const FPDF_ERR_PASSWORD = 4;

export interface OpenPdf {
  doc: number;
  pages: number;
  signed: boolean;
  encrypted: boolean;
  /** Encrypted and either opened without a password or with permissions short of everything: the
   *  permissions the file itself stores, not what this password may do. */
  locked: boolean;
  /** Frees the document and the copy of the file in PDFium's memory. Safe to call twice. */
  close(): void;
}

export type OpenOutcome = { ok: true; pdf: OpenPdf } | { ok: false; refusal: 'password' | 'wrong-password' | 'damaged' };

export function openPdf(P: WrappedPdfiumModule, bytes: Uint8Array, password = ''): OpenOutcome {
  const M = P.pdfium;
  const buf = M.wasmExports.malloc(Math.max(1, bytes.length));
  heap(P).set(bytes, buf);
  const doc = P.FPDF_LoadMemDocument(buf, bytes.length, password);
  if (!doc) {
    M.wasmExports.free(buf);
    if (P.FPDF_GetLastError() === FPDF_ERR_PASSWORD) return { ok: false, refusal: password ? 'wrong-password' : 'password' };
    return { ok: false, refusal: 'damaged' };
  }
  const encrypted = P.FPDF_GetSecurityHandlerRevision(doc) > 0;
  let open = true;
  return {
    ok: true,
    pdf: {
      doc, encrypted,
      pages: P.FPDF_GetPageCount(doc),
      signed: P.FPDF_GetSignatureCount(doc) > 0,
      locked: encrypted && (!password || ((P.FPDF_GetDocUserPermissions(doc) >>> 0) & ALL_PERMISSIONS) !== ALL_PERMISSIONS),
      close() {
        if (!open) return;
        open = false;
        P.FPDF_CloseDocument(doc);
        M.wasmExports.free(buf);
      },
    },
  };
}
