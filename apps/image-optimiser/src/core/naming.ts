import type { Options } from './types';

/** The naming-related settings makeOutName needs (a subset of Options). */
export type NameOptions = Pick<Options, 'prefix' | 'rename' | 'suffix' | 'lowercase' | 'slugify'>;

/** Split a filename into its stem and extension (ext includes the leading dot, or ''). */
function splitExt(name: string): [stem: string, ext: string] {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
}

// Characters that must never reach an output name or a ZIP entry: path separators, control
// characters, the invisible bidirectional overrides and isolates that disguise an extension, and
// what Windows refuses in a file name.
// eslint-disable-next-line no-control-regex
const UNSAFE = /[\/\\\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff:*?"<>|]/g;
const WINDOWS_DEVICE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;

/** A file name that is safe to save anywhere: no separators, control or override characters. */
export function safeFileName(name: string): string {
  let s = name.replace(UNSAFE, '_').replace(/[. ]+$/, '');
  if (!s || /^\.+$/.test(s)) s = 'image';
  if (WINDOWS_DEVICE.test(s)) s = '_' + s;
  return s;
}

/** Lowercase + collapse whitespace to '-', strip anything outside [a-z0-9._-], tidy dashes. */
function slugify(s: string): string {
  return s
    .replace(/\s+/g, '-')          // whitespace runs → single dash
    .replace(/[^a-zA-Z0-9._-]/g, '') // drop anything not filename-safe
    .replace(/-{2,}/g, '-')        // collapse repeated dashes
    .replace(/^-+|-+$/g, '');      // trim leading/trailing dashes
}

/**
 * Build the output filename: `prefix + stem + suffix` (+ optional lowercase/slugify) + ext.
 * If newExt is null the original extension is preserved (its case follows `lowercase`).
 * Sequential numbering is applied separately, on the main thread — see withSequenceNumber.
 */
export function makeOutName(name: string, opts: NameOptions, newExt: string | null): string {
  const [origStem, origExt] = splitExt(name);
  const stem = opts.rename.trim() || origStem; // a set rename replaces the original name
  let core = `${opts.prefix}${stem}${opts.suffix}`;
  let ext = newExt != null ? newExt : origExt;
  if (opts.lowercase) { core = core.toLowerCase(); ext = ext.toLowerCase(); }
  if (opts.slugify) core = slugify(core);
  return safeFileName(`${core}${ext}`);
}

/**
 * Append a batch sequence number before the extension, e.g. "scaled_photo-01.jpg".
 * Zero-padded to the width of the batch size so names sort correctly (min 2 digits).
 */
export function withSequenceNumber(name: string, n: number, total: number): string {
  const [stem, ext] = splitExt(name);
  const width = Math.max(2, String(total).length);
  return safeFileName(`${stem}-${String(n).padStart(width, '0')}${ext}`);
}

/**
 * The first free name: `name` itself, else `stem-2.ext`, `stem-3.ext` and so on. `exists` says
 * whether a name is taken. Saving to a folder uses it so an existing file is never replaced.
 */
export async function freeName(name: string, exists: (candidate: string) => Promise<boolean>): Promise<string> {
  if (!(await exists(name))) return name;
  const [stem, ext] = splitExt(name);
  for (let n = 2; n < 10_000; n++) {
    const candidate = `${stem}-${n}${ext}`;
    if (!(await exists(candidate))) return candidate;
  }
  throw new Error(`No free name for ${name}`);
}
