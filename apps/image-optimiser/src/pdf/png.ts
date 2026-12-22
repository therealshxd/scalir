// A small PNG writer for the page thumbnails. It needs no canvas, so it runs the same in the PDF
// worker and in tests, and a browser that adds noise to canvas pixels cannot change a thumbnail.
// Pages are opaque, so the pixels are written as RGB.
import { zlibSync } from 'fflate';

let table: Uint32Array | undefined;
function crc32(parts: Uint8Array[]): number {
  if (!table) {
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (const p of parts) for (let i = 0; i < p.length; i++) c = table[(c ^ p[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32([out.subarray(4, 8 + data.length)]));
  return out;
}

/** RGBA pixels (alpha ignored) as a PNG. */
export function encodePngRgb(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Uint8Array {
  const row = width * 3;
  const raw = new Uint8Array((row + 1) * height); // each row starts with filter type 0 (none)
  for (let y = 0; y < height; y++) {
    let o = y * (row + 1) + 1, i = y * width * 4;
    for (let x = 0; x < width; x++, i += 4) { raw[o++] = rgba[i]; raw[o++] = rgba[i + 1]; raw[o++] = rgba[i + 2]; }
  }
  const head = new Uint8Array(13);
  const hv = new DataView(head.buffer);
  hv.setUint32(0, width); hv.setUint32(4, height);
  head[8] = 8; head[9] = 2; // 8 bits, colour type 2 (RGB)
  const parts = [
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    chunk('IHDR', head), chunk('IDAT', zlibSync(raw, { level: 3 })), chunk('IEND', new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
