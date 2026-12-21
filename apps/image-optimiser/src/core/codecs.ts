// Browser/Web-Worker codecs backed by jSquash WASM (MozJPEG, libwebp, libpng)
// and libheif-js for HEIC/HEIF input. Not used in unit tests (mock codecs only).
import { decode as decodeJpeg, encode as encodeJpeg } from '@jsquash/jpeg';
import { decode as decodePng, encode as encodePng } from '@jsquash/png';
// Only the encoder is imported: @jsquash/webp's bundled decoder is a 2020 libwebp from before the
// CVE-2023-4863 fix, so WebP is decoded by the browser's own decoder instead.
import encodeWebp from '@jsquash/webp/encode.js';
import resizeImage from '@jsquash/resize';
import type { Codecs, Fmt, InputFmt, ImageDataLike } from './types';
import { hasIccProfile } from './metadata';

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

// Lazy-loaded libheif instance — only initialised when a HEIC file is processed.
let _libheif: any = null;
async function getLibheif() {
  if (!_libheif) {
    const mod = await import('libheif-js/libheif-wasm/libheif-bundle.mjs');
    const factory = mod.default as (...args: any[]) => any;
    const result = factory();
    _libheif = (result && typeof result.then === 'function') ? await result : result;
  }
  return _libheif;
}

// AVIF (@jsquash/avif) is a heavy WASM codec — load it lazily, only when an AVIF
// file is decoded or AVIF output is selected, so it stays out of the initial bundle.
let _avif: typeof import('@jsquash/avif') | null = null;
async function getAvif() {
  if (!_avif) _avif = await import('@jsquash/avif');
  return _avif;
}

// TIFF has no jSquash codec and browsers can't decode it natively — use utif2.
async function decodeTiff(bytes: Uint8Array): Promise<ImageDataLike> {
  const UTIF = await import('utif2');
  const ab = toArrayBuffer(bytes);
  const ifds = UTIF.decode(ab);
  if (!ifds?.length) throw new Error('no images found in TIFF file');
  const ifd = ifds[0];
  UTIF.decodeImage(ab, ifd);
  const rgba = UTIF.toRGBA8(ifd); // Uint8Array, RGBA
  return { data: new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.byteLength), width: ifd.width, height: ifd.height };
}

// The browser's own decoders: GIF and BMP have no jSquash codec, WebP is decoded here for safety,
// and JPEG, PNG and AVIF go this way when the file carries an ICC profile (the WASM decoders drop
// it, so wide-gamut colours come out dull; the browser converts them to sRGB).
// createImageBitmap + OffscreenCanvas work inside Web Workers and read the first frame of an
// animated GIF. createImageBitmap also applies the EXIF orientation itself, so the result is
// marked as already rotated.
async function decodeNative(bytes: Uint8Array, mime: string): Promise<ImageDataLike> {
  const blob = new Blob([toArrayBuffer(bytes)], { type: mime });
  const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  try {
    const canvas = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('OffscreenCanvas 2D context unavailable');
    ctx.drawImage(bmp, 0, 0);
    const id = ctx.getImageData(0, 0, bmp.width, bmp.height);
    return { data: id.data, width: id.width, height: id.height, orientationApplied: true };
  } finally {
    bmp.close();
  }
}

// Privacy browsers (Brave, Firefox with resistFingerprinting, some extensions) add noise to or
// blank what a canvas reads back, which would silently damage every pixel. Draw known colours
// once and compare; the answer is kept for the life of the worker.
let _readback: Promise<boolean> | null = null;
export function nativeReadbackFaithful(): Promise<boolean> {
  if (!_readback) {
    _readback = (async () => {
      try {
        const n = 16;
        const canvas = new OffscreenCanvas(n, n);
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return false;
        const want: number[] = [];
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const c = [(x * 16 + 7) & 255, (y * 16 + 3) & 255, ((x * 7 + y * 13) * 5 + 11) & 255];
          want.push(...c, 255);
          ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
          ctx.fillRect(x, y, 1, 1);
        }
        const got = ctx.getImageData(0, 0, n, n).data;
        for (let i = 0; i < want.length; i++) if (got[i] !== want[i]) return false;
        return true;
      } catch {
        return false;
      }
    })();
  }
  return _readback;
}

const BLOCKED_WEBP =
  "This browser blocks reading image pixels (canvas protection), so WebP files can't be opened here. " +
  'Allow canvas access for this site, or use a different browser.';

async function decodeWebpNative(bytes: Uint8Array): Promise<ImageDataLike> {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas === 'undefined') {
    throw new Error("This browser can't open WebP files.");
  }
  if (!(await nativeReadbackFaithful())) throw new Error(BLOCKED_WEBP);
  return decodeNative(bytes, 'image/webp');
}

async function decodeHeic(bytes: Uint8Array): Promise<ImageDataLike> {
  const libheif = await getLibheif();
  const decoder = new libheif.HeifDecoder();
  const images: any[] = decoder.decode(bytes);
  if (!images?.length) throw new Error('no images found in HEIC file');
  const img = images[0];
  const w: number = img.get_width();
  const h: number = img.get_height();
  return new Promise((resolve, reject) => {
    const out: ImageDataLike = { data: new Uint8ClampedArray(w * h * 4), width: w, height: h };
    img.display(out, (result: ImageDataLike | null) => {
      if (!result) reject(new Error('HEIC render failed'));
      else resolve(result);
    });
  });
}

const NATIVE_MIME = { jpeg: 'image/jpeg', png: 'image/png', avif: 'image/avif' } as const;

export const jsquashCodecs: Codecs = {
  async decode(fmt: InputFmt, bytes: Uint8Array): Promise<ImageDataLike> {
    if (fmt === 'heic') return decodeHeic(bytes);
    if (fmt === 'tiff') return decodeTiff(bytes);
    if (fmt === 'gif') return decodeNative(bytes, 'image/gif');
    if (fmt === 'bmp') return decodeNative(bytes, 'image/bmp');
    if (fmt === 'webp') return decodeWebpNative(bytes); // never the bundled 2020 libwebp
    // A profile means the colours need converting: use the browser when it can read the pixels
    // faithfully, and fall back to the WASM decoder (which ignores the profile) when it cannot.
    if (hasIccProfile(fmt, bytes) && (await nativeReadbackFaithful().catch(() => false))) {
      try {
        return await decodeNative(bytes, NATIVE_MIME[fmt]);
      } catch {
        // fall through to the WASM decoder
      }
    }
    const ab = toArrayBuffer(bytes);
    if (fmt === 'avif') {
      const out = await (await getAvif()).decode(ab);
      if (!out) throw new Error('AVIF decode failed');
      return out as ImageDataLike;
    }
    return (fmt === 'jpeg' ? await decodeJpeg(ab) : await decodePng(ab)) as ImageDataLike;
  },

  async encode(fmt: Fmt, image: ImageDataLike, quality: number): Promise<Uint8Array> {
    const data = image as unknown as ImageData;
    let ab: ArrayBuffer;
    if (fmt === 'jpeg') ab = await encodeJpeg(data, { quality });
    else if (fmt === 'webp') ab = await encodeWebp(data, { quality });
    else if (fmt === 'avif') ab = await (await getAvif()).encode(data, { quality });
    else ab = await encodePng(data); // PNG is lossless; quality ignored
    return new Uint8Array(ab);
  },

  async resize(image: ImageDataLike, width: number, height: number): Promise<ImageDataLike> {
    const out = await resizeImage(image as unknown as ImageData, {
      width,
      height,
      method: 'lanczos3', // high-quality downscaling, like the prototype's LANCZOS
    });
    return out as ImageDataLike;
  },
};
