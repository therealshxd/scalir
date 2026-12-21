// Lossless metadata removal. An original that is passed through (copied or kept) must not carry
// the camera's EXIF, GPS, XMP or comments, because the site promises they are gone from the
// export. Each stripper copies the bytes it keeps untouched (no re-encode, no quality loss) and
// returns null when the file cannot be read safely: the caller then uses the re-encoded result.
import type { InputFmt } from './types';
import { readJpegOrientation } from './exif';

const ascii = (b: Uint8Array, at: number, len: number): string => {
  let s = '';
  for (let i = 0; i < len && at + i < b.length; i++) s += String.fromCharCode(b[at + i]);
  return s;
};

function concat(parts: Uint8Array[]): Uint8Array {
  let n = 0;
  for (const p of parts) n += p.length;
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** An Exif block holding only the orientation, so a rotated photo still shows the right way up. */
function orientationExif(o: number): Uint8Array {
  const body = [
    0x45, 0x78, 0x69, 0x66, 0, 0,             // "Exif\0\0"
    0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8,          // big-endian TIFF header, IFD0 at offset 8
    0, 1,                                     // one entry
    0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, // Orientation, SHORT, count 1, value
    0, 0, 0, 0,                               // no next IFD
  ];
  const len = body.length + 2;
  return new Uint8Array([0xff, 0xe1, len >> 8, len & 0xff, ...body]);
}

/** JPEG: keeps the picture, JFIF, ICC and Adobe segments; drops Exif, XMP, comments, MPF, anything after EOI. */
export function stripJpeg(bytes: Uint8Array): Uint8Array | null {
  const n = bytes.length;
  if (n < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const orientation = readJpegOrientation(bytes);
  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  let off = 2;
  let exifAdded = orientation <= 1 || orientation > 8;
  const addExif = () => { if (!exifAdded) { parts.push(orientationExif(orientation)); exifAdded = true; } };

  while (off < n) {
    if (bytes[off] !== 0xff) return null;                 // a marker must start here
    let m = off + 1;
    while (m < n && bytes[m] === 0xff) m++;               // fill bytes
    if (m >= n) return null;
    const marker = bytes[m];
    const start = off;
    if (marker === 0xd9) {                                // EOI: the picture ends here
      addExif();
      parts.push(bytes.subarray(m - 1, m + 1));
      return concat(parts);
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8) || marker === 0x00) {
      off = m + 1;                                        // standalone marker
      parts.push(bytes.subarray(start, off));
      continue;
    }
    if (m + 2 >= n) return null;
    const size = (bytes[m + 1] << 8) | bytes[m + 2];
    if (size < 2 || m + 1 + size > n) return null;
    const segEnd = m + 1 + size;
    const data = m + 3;

    let keep = true;
    let jfif = false;
    if (marker >= 0xe0 && marker <= 0xef) {
      if (marker === 0xe0) keep = jfif = ascii(bytes, data, 5) === 'JFIF\0';
      else if (marker === 0xe2) keep = ascii(bytes, data, 12) === 'ICC_PROFILE\0';
      else if (marker === 0xee) keep = ascii(bytes, data, 5) === 'Adobe';
      else keep = false;
    } else if (marker === 0xfe) keep = false;             // COM
    if (keep && !jfif) addExif();                         // the orientation goes after JFIF, before the rest
    if (keep) parts.push(bytes.subarray(start, segEnd));
    if (jfif) addExif();

    off = segEnd;
    if (marker === 0xda) {                                // entropy-coded data up to the next real marker
      while (off < n) {
        if (bytes[off] === 0xff && off + 1 < n) {
          const nx = bytes[off + 1];
          if (nx === 0x00 || (nx >= 0xd0 && nx <= 0xd7)) { off += 2; continue; }
          if (nx === 0xff) { off++; continue; }
          break;
        }
        off++;
      }
      parts.push(bytes.subarray(segEnd, off));
    }
  }
  return null; // no EOI: truncated
}

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
// Ancillary chunks that affect how the picture looks. Everything else ancillary (text, time,
// Exif, C2PA, vendor chunks) is dropped; critical chunks (an uppercase first letter) are kept.
const PNG_KEEP = new Set([
  'cHRM', 'gAMA', 'iCCP', 'sBIT', 'sRGB', 'cICP', 'mDCV', 'cLLI', 'bKGD', 'hIST', 'pHYs', 'sPLT', 'tRNS',
  'acTL', 'fcTL', 'fdAT',
]);

/** PNG: drops text, time and Exif chunks and anything after IEND; keeps the colour chunks. */
export function stripPng(bytes: Uint8Array): Uint8Array | null {
  const n = bytes.length;
  if (n < 20) return null;
  for (let i = 0; i < 8; i++) if (bytes[i] !== PNG_SIG[i]) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, n);
  const parts: Uint8Array[] = [bytes.subarray(0, 8)];
  let off = 8;
  while (off + 12 <= n) {
    const len = dv.getUint32(off);
    const type = ascii(bytes, off + 4, 4);
    const end = off + 12 + len;
    if (len > 0x7fffffff || end > n) return null;
    const critical = type.charCodeAt(0) < 0x61;
    if (critical || PNG_KEEP.has(type)) parts.push(bytes.subarray(off, end));
    off = end;
    if (type === 'IEND') return concat(parts);
  }
  return null;
}

/** WebP: drops EXIF and XMP chunks, fixes the VP8X flags and the RIFF size; keeps ICC and the picture. */
export function stripWebp(bytes: Uint8Array): Uint8Array | null {
  const n = bytes.length;
  if (n < 20 || ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WEBP') return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, n);
  const riffEnd = 8 + dv.getUint32(4, true);
  if (riffEnd > n || riffEnd < 20) return null;
  const parts: Uint8Array[] = [];
  let off = 12;
  while (off + 8 <= riffEnd) {
    const type = ascii(bytes, off, 4);
    const len = dv.getUint32(off + 4, true);
    const end = off + 8 + len + (len & 1);
    if (off + 8 + len > riffEnd) return null;
    if (type === 'EXIF' || type === 'XMP ') {
      // dropped
    } else if (type === 'VP8X') {
      if (len < 10) return null;
      const chunk = bytes.slice(off, Math.min(end, riffEnd));
      chunk[8] &= ~(0x08 | 0x04);                         // no EXIF, no XMP
      parts.push(chunk);
    } else {
      parts.push(bytes.subarray(off, Math.min(end, riffEnd)));
    }
    off = end;
  }
  const body = concat(parts);
  const out = new Uint8Array(12 + body.length);
  out.set(bytes.subarray(0, 12));
  out.set(body, 12);
  new DataView(out.buffer).setUint32(4, out.length - 8, true);
  return out;
}

const BMFF_OK = new Set(['ftyp', 'meta', 'mdat', 'free', 'skip', 'moov', 'moof', 'mfra', 'sidx', 'styp']);

type Box = { type: string; start: number; body: number; end: number };

function boxes(b: Uint8Array, from: number, to: number): Box[] | null {
  const out: Box[] = [];
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let off = from;
  while (off < to) {
    if (off + 8 > to) return null;
    let size = dv.getUint32(off);
    const type = ascii(b, off + 4, 4);
    let body = off + 8;
    if (size === 1) {
      if (off + 16 > to) return null;
      const hi = dv.getUint32(off + 8), lo = dv.getUint32(off + 12);
      if (hi > 0) return null;
      size = lo; body = off + 16;
    } else if (size === 0) size = to - off;
    if (size < body - off || off + size > to) return null;
    out.push({ type, start: off, body, end: off + size });
    off += size;
  }
  return out;
}

/**
 * AVIF (and other ISO BMFF files) are passed through only when they carry no Exif or XMP item
 * and nothing unexpected. Returns the bytes unchanged, or null.
 */
export function stripAvif(bytes: Uint8Array): Uint8Array | null {
  try {
    const top = boxes(bytes, 0, bytes.length);
    if (!top || !top.length || top[0].type !== 'ftyp') return null;
    for (const b of top) if (!BMFF_OK.has(b.type)) return null;
    for (const meta of top.filter((b) => b.type === 'meta')) {
      const kids = boxes(bytes, meta.body + 4, meta.end); // full box: 4 bytes of version and flags
      if (!kids) return null;
      for (const iinf of kids.filter((k) => k.type === 'iinf')) {
        const version = bytes[iinf.body];
        const first = iinf.body + 4 + (version === 0 ? 2 : 4);
        const infes = boxes(bytes, first, iinf.end);
        if (!infes) return null;
        for (const infe of infes) {
          if (infe.type !== 'infe') return null;
          const v = bytes[infe.body];
          if (v < 2) return null;                         // version 0/1 has no item type: cannot tell
          const itemType = ascii(bytes, infe.body + (v === 3 ? 4 + 4 + 2 : 4 + 2 + 2), 4);
          if (itemType === 'Exif' || itemType === 'mime' || itemType === 'uri ') return null;
        }
      }
    }
    return bytes;
  } catch {
    return null;
  }
}

/**
 * The original bytes without metadata, or null when the file cannot be passed through safely
 * (unreadable, or an AVIF with an Exif or XMP item). Only formats that can be passed through are
 * handled: the others are always re-encoded.
 */
export function stripMetadata(fmt: InputFmt, bytes: Uint8Array): Uint8Array | null {
  try {
    if (fmt === 'jpeg') return stripJpeg(bytes);
    if (fmt === 'png') return stripPng(bytes);
    if (fmt === 'webp') return stripWebp(bytes);
    if (fmt === 'avif') return stripAvif(bytes);
  } catch {
    // an unreadable file is not passed through
  }
  return null;
}

/** True when the file carries an embedded ICC colour profile (the WASM decoders drop it). */
export function hasIccProfile(fmt: InputFmt, bytes: Uint8Array): boolean {
  try {
    if (fmt === 'jpeg') {
      let off = 2;
      while (off + 4 <= bytes.length && bytes[off] === 0xff) {
        const m = bytes[off + 1];
        if (m === 0xda || m === 0xd9) return false;
        const size = (bytes[off + 2] << 8) | bytes[off + 3];
        if (m === 0xe2 && ascii(bytes, off + 4, 12) === 'ICC_PROFILE\0') return true;
        off += 2 + size;
      }
      return false;
    }
    if (fmt === 'png') {
      const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      let off = 8;
      while (off + 12 <= bytes.length) {
        const type = ascii(bytes, off + 4, 4);
        if (type === 'iCCP') return true;
        if (type === 'IDAT' || type === 'IEND') return false;
        off += 12 + dv.getUint32(off);
      }
      return false;
    }
    if (fmt === 'avif') {
      const find = (from: number, to: number, path: string[]): Box | null => {
        const kids = boxes(bytes, from, to);
        if (!kids) return null;
        for (const k of kids) if (k.type === path[0]) {
          if (path.length === 1) return k;
          const inner = find(k.body + (k.type === 'meta' ? 4 : 0), k.end, path.slice(1));
          if (inner) return inner;
        }
        return null;
      };
      const iprp = find(0, bytes.length, ['meta', 'iprp', 'ipco']);
      if (!iprp) return false;
      for (const k of boxes(bytes, iprp.body, iprp.end) ?? []) {
        if (k.type === 'colr') { const t = ascii(bytes, k.body, 4); if (t === 'prof' || t === 'rICC') return true; }
      }
    }
  } catch {
    // treat as no profile
  }
  return false;
}
