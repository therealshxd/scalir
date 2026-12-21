// Reads an image's size from its header, before anything is decoded. A small file can declare an
// enormous picture (a 17 KB PNG needed about 1.8 GB), so the size is checked first.
import type { InputFmt } from './types';

/** The most pixels the tool will decode. */
export const MAX_PIXELS = 200_000_000;

const ascii = (b: Uint8Array, at: number, len: number): string => {
  let s = '';
  for (let i = 0; i < len && at + i < b.length; i++) s += String.fromCharCode(b[at + i]);
  return s;
};

function jpeg(b: Uint8Array): [number, number] | null {
  let off = 2;
  while (off + 4 <= b.length) {
    if (b[off] !== 0xff) { off++; continue; }
    const m = b[off + 1];
    if (m === 0xff) { off++; continue; }
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) { off += 2; continue; }
    if (m === 0xd9 || m === 0xda) return null;
    const size = (b[off + 2] << 8) | b[off + 3];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      if (off + 9 > b.length) return null;
      return [(b[off + 7] << 8) | b[off + 8], (b[off + 5] << 8) | b[off + 6]];
    }
    if (size < 2) return null;
    off += 2 + size;
  }
  return null;
}

function webp(b: Uint8Array): [number, number] | null {
  if (b.length < 30) return null;
  const type = ascii(b, 12, 4);
  const u24 = (o: number) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);
  if (type === 'VP8X') return [u24(24) + 1, u24(27) + 1];
  if (type === 'VP8L') return [((b[22] | (b[23] << 8)) & 0x3fff) + 1, (((b[23] | (b[24] << 8) | (b[25] << 16)) >> 6) & 0x3fff) + 1];
  if (type === 'VP8 ') return [(b[26] | (b[27] << 8)) & 0x3fff, (b[28] | (b[29] << 8)) & 0x3fff];
  return null;
}

function tiff(b: Uint8Array): [number, number] | null {
  if (b.length < 8) return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const little = b[0] === 0x49;
  const ifd = dv.getUint32(4, little);
  if (ifd + 2 > b.length) return null;
  const count = dv.getUint16(ifd, little);
  let w = 0, h = 0;
  for (let i = 0; i < count; i++) {
    const e = ifd + 2 + i * 12;
    if (e + 12 > b.length) break;
    const tag = dv.getUint16(e, little);
    if (tag !== 256 && tag !== 257) continue;
    const type = dv.getUint16(e + 2, little);
    const v = type === 3 ? dv.getUint16(e + 8, little) : dv.getUint32(e + 8, little);
    if (tag === 256) w = v; else h = v;
  }
  return w && h ? [w, h] : null;
}

// The largest 'ispe' (image spatial extents) property in an AVIF or HEIC file. They sit inside
// meta > iprp > ipco, but a plain scan for the box type is enough to read the declared sizes.
function ispe(b: Uint8Array): [number, number] | null {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let best: [number, number] | null = null;
  for (let i = 4; i + 16 <= b.length; i++) {
    if (b[i] === 0x69 && b[i + 1] === 0x73 && b[i + 2] === 0x70 && b[i + 3] === 0x65 && dv.getUint32(i - 4) === 20) {
      const w = dv.getUint32(i + 8), h = dv.getUint32(i + 12);
      if (!best || w * h > best[0] * best[1]) best = [w, h];
    }
  }
  return best;
}

/** [width, height] as the header declares them, or null when they cannot be read. */
export function readDimensions(fmt: InputFmt, b: Uint8Array): [number, number] | null {
  try {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    switch (fmt) {
      case 'jpeg': return jpeg(b);
      case 'png': return b.length >= 24 ? [dv.getUint32(16), dv.getUint32(20)] : null;
      case 'gif': return b.length >= 10 ? [dv.getUint16(6, true), dv.getUint16(8, true)] : null;
      case 'bmp': {
        if (b.length < 26) return null;
        return dv.getUint32(14, true) === 12
          ? [dv.getUint16(18, true), dv.getUint16(20, true)]
          : [Math.abs(dv.getInt32(18, true)), Math.abs(dv.getInt32(22, true))];
      }
      case 'webp': return webp(b);
      case 'tiff': return tiff(b);
      case 'avif': case 'heic': return ispe(b);
    }
  } catch {
    // unreadable header: the decoder decides
  }
  return null;
}

/** A plain-English refusal when the header declares more than MAX_PIXELS, otherwise null. */
export function tooLarge(fmt: InputFmt, b: Uint8Array): string | null {
  const d = readDimensions(fmt, b);
  if (!d) return null;
  const px = d[0] * d[1];
  if (px <= MAX_PIXELS) return null;
  const mp = Math.round(px / 1e6);
  return `This image is ${d[0]} × ${d[1]} (${mp.toLocaleString('en-GB')} megapixels), more than the ${MAX_PIXELS / 1e6} megapixel limit, so it was not opened.`;
}

/** Megapixels declared by the header (0 when unknown), for scheduling big images one at a time. */
export function megapixels(fmt: InputFmt, b: Uint8Array): number {
  const d = readDimensions(fmt, b);
  return d ? (d[0] * d[1]) / 1e6 : 0;
}
