import type { Codecs, Fmt, InputFmt, ImageDataLike, Options, OptimiseResult } from './types';
import { DEFAULT_OPTIONS } from './types';
import { detectFormat, computeResize, bestQualityUnder, mimeOf, extForFmt, QUALITY_LADDER } from './rules';
import { makeOutName } from './naming';
import { readJpegOrientation, applyOrientation } from './exif';
import { stripMetadata } from './metadata';
import { tooLarge } from './dimensions';

// How tightly each lossy format packs a photo, roughly: a higher one can match a lower one's
// picture in fewer bytes. Formats not listed (PNG, GIF, TIFF, BMP) count as 0.
const PACKING: Record<string, number> = { jpeg: 1, webp: 2, avif: 3, heic: 3 };

/**
 * Optimise a single image per the three rules:
 *  1. Resize so the longest side is <= maxDim (aspect kept, no crop).
 *  2. If still over maxBytes, re-encode at the best quality that fits,
 *     converting to WebP when that yields a meaningfully smaller file.
 *  3. Output name = prefix + original stem + ext (ext changes only on convert).
 */
export async function optimise(
  name: string,
  bytes: Uint8Array,
  codecs: Codecs,
  options: Partial<Options> = {},
): Promise<OptimiseResult> {
  const opts: Options = { ...DEFAULT_OPTIONS, ...options };
  const res: OptimiseResult = {
    name, outName: '', status: 'ok', action: '', resized: false, compressed: false,
    converted: false, copied: false, origDims: [0, 0], newDims: [0, 0], origBytes: bytes.length,
    newBytes: 0, outType: '', message: '',
  };

  const inputFmt: InputFmt | null = detectFormat(name, bytes);
  if (!inputFmt) { res.status = 'skipped'; res.message = 'unsupported format'; return res; }

  // A small file can declare a huge picture: refuse it before anything is decoded.
  const big = tooLarge(inputFmt, bytes);
  if (big) { res.status = 'error'; res.message = big; return res; }

  let img: ImageDataLike;
  try {
    img = await codecs.decode(inputFmt, bytes);
  } catch (e: any) {
    res.status = 'error';
    res.message = 'decode failed: ' + (e?.message ?? String(e));
    return res;
  }

  // Rule 1a: honour EXIF orientation for JPEGs (codecs don't auto-rotate).
  if (inputFmt === 'jpeg' && !img.orientationApplied) {
    const o = readJpegOrientation(bytes);
    if (o > 1) img = applyOrientation(img, o);
  }
  res.origDims = [img.width, img.height];

  // Rule 1b: resize per the chosen mode (longest side / width / height / percent).
  const target = computeResize(img.width, img.height, opts);
  if (target) {
    img = await codecs.resize(img, target[0], target[1]);
    res.resized = true;
  }
  res.newDims = [img.width, img.height];

  // Choose the output format. 'auto' keeps the input format when that format has an
  // encoder (jpeg/png/webp/avif); decode-only inputs fall back to a sensible default
  // (HEIC → JPEG; GIF/TIFF/BMP → WebP, which keeps any alpha and compresses well).
  // A forced choice always wins. Mark converted whenever the output format differs
  // from the input so the extension is updated downstream. AVIF is never chosen by
  // 'auto' for a non-AVIF input (it's a slow encode) — only when explicitly forced.
  const ENCODABLE: InputFmt[] = ['jpeg', 'png', 'webp', 'avif'];
  const inputAsFmt: Fmt | null = ENCODABLE.includes(inputFmt) ? (inputFmt as Fmt) : null;
  const forced = opts.outputFormat !== 'auto';
  const baseFmt: Fmt = opts.outputFormat !== 'auto'
    ? opts.outputFormat
    : (inputAsFmt ?? (inputFmt === 'heic' ? 'jpeg' : 'webp'));
  if (baseFmt !== inputAsFmt) res.converted = true;

  // Per-image manual quality (compare view): encode ONCE at exactly this quality, ignoring the
  // size cap and copy-through. The caller pins outputFormat to the batch result's format, so the
  // compare varies only quality. PNG ignores quality (lossless), but the UI disables the slider
  // for lossless outputs so this stays meaningful.
  if (opts.fixedQuality != null) {
    const q = Math.max(1, Math.min(100, Math.round(opts.fixedQuality)));
    const out = await codecs.encode(baseFmt, img, q);
    res.compressed = true;
    res.outBytes = out;
    res.newBytes = out.length;
    res.outName = makeOutName(name, opts, res.converted ? extForFmt(baseFmt) : null);
    res.outType = mimeOf(baseFmt);
    const bits: string[] = [];
    if (res.resized) bits.push(`resized ${res.origDims[0]}×${res.origDims[1]}→${res.newDims[0]}×${res.newDims[1]}`);
    bits.push(`quality ${q} · ${Math.round(res.newBytes / 1024)}KB`);
    if (res.converted) bits.push(`→ ${baseFmt.toUpperCase()}`);
    res.action = bits.join(', ');
    return res;
  }

  // Copy-through: already within both caps and not converting → emit the original bytes
  // unchanged rather than re-encoding (which can needlessly enlarge or rewrite a fine file).
  // The bytes are the original's picture, without its metadata (EXIF, GPS, XMP, comments). A file
  // that cannot be stripped safely is not passed through: it is re-encoded below.
  const clean = !res.resized && !res.converted && bytes.length <= opts.maxBytes ? stripMetadata(inputFmt, bytes) : null;
  if (clean && clean.length <= opts.maxBytes) {
    res.copied = true;
    res.outBytes = clean;                                  // the original picture, metadata removed
    res.newBytes = clean.length;
    res.outName = makeOutName(name, opts, null);           // keep original name + extension
    res.outType = mimeOf(baseFmt);                         // == input mime (not converted)
    res.action = `copied · already under ${Math.round(opts.maxBytes / 1024)}KB`;
    return res;
  }

  const ceil = QUALITY_LADDER[0];

  // Rule 2: encode at top quality, then shrink to fit if needed.
  let best = await codecs.encode(baseFmt, img, ceil);
  let bestFmt: Fmt = baseFmt;

  if (best.length > opts.maxBytes) {
    // Auto mode only: try WebP as an alternative when allowed (often much smaller).
    if (!forced && opts.allowWebp && baseFmt !== 'webp') {
      const webp = await codecs.encode('webp', img, ceil);
      if (webp.length < best.length * opts.webpAdvantage) {
        best = webp; bestFmt = 'webp'; res.converted = true;
      }
    }
    // Lossy format: find the highest quality that still fits (closest under the cap).
    if (best.length > opts.maxBytes && (bestFmt === 'jpeg' || bestFmt === 'webp' || bestFmt === 'avif')) {
      best = await bestQualityUnder(
        (q) => codecs.encode(bestFmt, img, q), opts.qualityFloor, ceil, opts.maxBytes,
      );
    }
    // PNG is lossless; in auto mode fall back to WebP if it helps (a forced PNG stays PNG).
    if (best.length > opts.maxBytes && bestFmt === 'png' && !forced && opts.allowWebp) {
      const webp = await bestQualityUnder(
        (q) => codecs.encode('webp', img, q), opts.qualityFloor, ceil, opts.maxBytes,
      );
      if (webp.length < best.length) { best = webp; bestFmt = 'webp'; res.converted = true; }
    }
    res.compressed = true;
  }

  // Shrinking or converting must not hand back a bigger file than the one that came in. The ladder's
  // top rung is accepted when it is under the size cap, which an already well-compressed photo can
  // pass while growing (a 479 KB JPEG became a 784 KB WebP, or a 606 KB resized JPEG). Then take the
  // best quality that is smaller than the original, never below the quality floor. If even the floor
  // is not smaller, today's result stands (and is flagged larger downstream). Only when the output
  // packs at least as tightly as the input: a HEIC saved as JPEG is meant to grow, and forcing it
  // under the HEIC's size would cost visible quality.
  if (best.length >= bytes.length && bestFmt !== 'png' && PACKING[bestFmt] >= (PACKING[inputFmt] ?? 0)) {
    const fmt = bestFmt;
    const smaller = await bestQualityUnder(
      (q) => codecs.encode(fmt, img, q), opts.qualityFloor, ceil, bytes.length - 1,
    );
    if (smaller.length < bytes.length) { best = smaller; res.compressed = true; }
  }

  res.outName = makeOutName(name, opts, res.converted ? extForFmt(bestFmt) : null);
  res.outBytes = best;
  res.newBytes = best.length;
  res.outType = mimeOf(bestFmt);

  const bits: string[] = [];
  if (res.resized) bits.push(`resized ${res.origDims[0]}×${res.origDims[1]}→${res.newDims[0]}×${res.newDims[1]}`);
  if (res.compressed) bits.push(`compressed ${Math.round(res.origBytes / 1024)}KB→${Math.round(res.newBytes / 1024)}KB`);
  if (res.converted) bits.push(`→ ${bestFmt.toUpperCase()}`);
  if (!bits.length) bits.push('already within limits');
  res.action = bits.join(', ');
  if (res.newBytes > opts.maxBytes) res.message = 'still over size limit at quality floor';
  return res;
}
