// Adding and removing a password. Adding locks a file with AES-256 and every permission allowed:
// Scalir sets no limits on printing or copying, which only ask other apps to behave. Removing opens
// a file with the password the person knows and saves it without one. It never guesses or cracks
// a password, and it leaves alone a file whose author restricted it.
import { PDFDocument } from '@cantoo/pdf-lib';
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import { editRefusal, FULL_PERMISSIONS, openPdf, REFUSAL_MESSAGES, type PdfRefusal } from './guard';
import { dropStructural } from './scrub';
import { savePacked } from './writer';

export type ProtectRefusal = PdfRefusal | 'already-protected' | 'not-protected' | 'empty-password' | 'pdf-a' | 'failed';

export const PROTECT_MESSAGES: Record<ProtectRefusal, string> = {
  ...REFUSAL_MESSAGES,
  'already-protected': 'This PDF already has a password. Open it first with its password, then add a new one.',
  'not-protected': 'This PDF does not have a password.',
  'empty-password': 'Type a password to continue.',
  'pdf-a': 'This is a PDF/A archive file, and the standard does not allow passwords. Scalir leaves it as it is.',
  failed: 'Scalir could not rewrite this PDF. It is as it was.',
};

export type ProtectResult =
  | { ok: true; bytes: Uint8Array; pages: number }
  | { ok: false; refusal: ProtectRefusal; message: string };

const no = (refusal: ProtectRefusal): ProtectResult => ({ ok: false, refusal, message: PROTECT_MESSAGES[refusal] });

export interface AddPasswordOptions {
  password: string;
  /** For a signed file: the person has agreed that the signature will no longer be valid. */
  breakSignature?: boolean;
}

/** Locks a PDF that has no password with this one. */
export async function addPassword(P: WrappedPdfiumModule, bytes: Uint8Array, opts: AddPasswordOptions): Promise<ProtectResult> {
  if (!opts.password) return no('empty-password');
  // Opened with no password: a file that needs one is already protected.
  const opened = openPdf(P, bytes, '');
  if ('refusal' in opened) return no(opened.refusal === 'password' ? 'already-protected' : opened.refusal);
  let pages = 0;
  try {
    pages = opened.pages;
    if (opened.encrypted) return no(editRefusal(P, opened, '') === 'locked' ? 'locked' : 'already-protected');
    if (editRefusal(P, opened, '') === 'signed' && !opts.breakSignature) return no('signed');
  } finally {
    opened.close();
  }
  try {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false, preserveXFA: true });
    dropStructural(pdf.context);
    pdf.encrypt({ userPassword: opts.password, ownerPassword: opts.password, algorithm: 'AES-256', permissions: FULL_PERMISSIONS });
    return { ok: true, bytes: await savePacked(pdf), pages };
  } catch (err) {
    return no(/PDF\/A/.test(String((err as Error)?.message)) ? 'pdf-a' : 'failed');
  }
}

/** Opens a PDF with the password the person knows and saves it without one. */
export async function removePassword(P: WrappedPdfiumModule, bytes: Uint8Array, password: string): Promise<ProtectResult> {
  const opened = openPdf(P, bytes, password);
  if ('refusal' in opened) return no(opened.refusal);
  let pages = 0;
  try {
    pages = opened.pages;
    if (!opened.encrypted) return no('not-protected');
    // Opens with no password at all, so it holds only the author's limits: not ours to lift.
    if (!password) return no('locked');
    const why = editRefusal(P, opened, password);
    if (why) return no(why);
  } finally {
    opened.close();
  }
  try {
    const pdf = await PDFDocument.load(bytes, { password, updateMetadata: false, preserveXFA: true });
    // The old file's encrypted cross-reference stream would otherwise be written out as it was.
    dropStructural(pdf.context);
    const out = await savePacked(pdf);
    return { ok: true, bytes: out, pages };
  } catch {
    return no('failed');
  }
}
