// What every PDF tool checks before it opens a file for changing: can it be read, does it need a
// password, is it signed, did its author lock it. One place, so the compressor, the page organiser,
// the password tools, the hidden-details tool and redaction all follow the same rule.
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

export interface OpenedPdf {
  doc: number;
  pages: number;
  encrypted: boolean;
  signed: boolean;
  /** Encrypted and either opened without a password or with permissions short of everything: the
   *  permissions the file itself stores, not what this password may do. */
  locked: boolean;
  /** Closes the document and frees the copy of the file in PDFium's memory. Safe to call twice. */
  close(): void;
}

/** Why a file would not open at all. */
export type OpenRefusal = 'password' | 'wrong-password' | 'damaged';

/** Opens a file in PDFium, or says why it will not open. */
export function openPdf(P: WrappedPdfiumModule, bytes: Uint8Array, password = ''): OpenedPdf | { refusal: OpenRefusal } {
  const M = P.pdfium;
  const buf = M.wasmExports.malloc(Math.max(1, bytes.length));
  heap(P).set(bytes, buf);
  const doc = P.FPDF_LoadMemDocument(buf, bytes.length, password);
  if (!doc) {
    M.wasmExports.free(buf);
    if (P.FPDF_GetLastError() === FPDF_ERR_PASSWORD) return { refusal: password ? 'wrong-password' : 'password' };
    return { refusal: 'damaged' };
  }
  const encrypted = P.FPDF_GetSecurityHandlerRevision(doc) > 0;
  let open = true;
  return {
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
  };
}

/**
 * Whether a file that opened may be changed. A signed file would lose its signature. An encrypted
 * file that opens without a password is restricted by its owner; so is one whose password gives
 * less than every permission. The permissions the file itself stores are checked, not what this
 * password may do: the owner's password (or a user password equal to it) opens everything, and
 * re-saving would quietly lift the author's restrictions.
 */
export function editRefusal(o: OpenedPdf): 'signed' | 'locked' | null {
  if (o.signed) return 'signed';
  if (o.locked) return 'locked';
  return null;
}

/** Every permission, as a password-only file has: pdf-lib denies whatever is not named. */
export const FULL_PERMISSIONS = {
  printing: 'highResolution', modifying: true, copying: true, annotating: true,
  fillingForms: true, contentAccessibility: true, documentAssembly: true,
} as const;
