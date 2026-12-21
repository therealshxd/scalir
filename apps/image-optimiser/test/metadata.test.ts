import { describe, expect, test } from 'vitest';
import { stripMetadata, hasIccProfile } from '../src/core/metadata';
import { readJpegOrientation } from '../src/core/exif';
import { readDimensions, tooLarge, MAX_PIXELS } from '../src/core/dimensions';
import { detectFormat } from '../src/core/rules';
import { jpeg, png, webp, avif, GPS_TEXT, bytesContain } from './fixtures';

describe('JPEG', () => {
  test('GPS in Exif, XMP and comments is gone; JFIF, ICC and the picture stay', () => {
    const src = jpeg({ exif: true, xmp: true, comment: 'taken at home', icc: true });
    expect(bytesContain(src, GPS_TEXT)).toBe(true);
    const out = stripMetadata('jpeg', src)!;
    expect(out).not.toBeNull();
    expect(bytesContain(out, GPS_TEXT)).toBe(false);
    expect(bytesContain(out, 'Canon')).toBe(false);
    expect(bytesContain(out, 'taken at home')).toBe(false);
    expect(bytesContain(out, 'JFIF')).toBe(true);
    expect(bytesContain(out, 'ICC_PROFILE')).toBe(true);
    expect(out.length).toBeLessThan(src.length);
    expect(detectFormat('a.jpg', out)).toBe('jpeg');
    expect(readDimensions('jpeg', out)).toEqual([10, 10]);
  });

  test('a second file after the EOI (a motion photo) is cut', () => {
    const src = jpeg({ trailer: [...Buffer.from('ftypmp42' + GPS_TEXT)] });
    const out = stripMetadata('jpeg', src)!;
    expect(bytesContain(out, GPS_TEXT)).toBe(false);
    expect(out[out.length - 2]).toBe(0xff);
    expect(out[out.length - 1]).toBe(0xd9);
  });

  test('orientation above 1 survives as an orientation-only Exif; 1 leaves no Exif', () => {
    const rotated = stripMetadata('jpeg', jpeg({ exif: true, orientation: 6 }))!;
    expect(readJpegOrientation(rotated)).toBe(6);
    expect(bytesContain(rotated, GPS_TEXT)).toBe(false);
    expect(bytesContain(rotated, 'Canon')).toBe(false);
    const upright = stripMetadata('jpeg', jpeg({ exif: true, orientation: 1 }))!;
    expect(bytesContain(upright, 'Exif')).toBe(false);
  });

  test('an unreadable or truncated JPEG is not passed through', () => {
    expect(stripMetadata('jpeg', new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4]))).toBeNull();
    expect(stripMetadata('jpeg', jpeg().subarray(0, 40))).toBeNull();
    expect(stripMetadata('jpeg', new Uint8Array(100))).toBeNull();
  });

  test('corrupt Exif never throws and gives orientation 1', () => {
    expect(readJpegOrientation(jpeg({ badExif: true }))).toBe(1);
    const cut = jpeg({ exif: true, orientation: 6 }).subarray(0, 40);
    expect(readJpegOrientation(cut)).toBe(1);
    expect(stripMetadata('jpeg', jpeg({ badExif: true }))).not.toBeNull();
  });

  test('orientation is found after an XMP block', () => {
    expect(readJpegOrientation(jpeg({ xmp: true, exif: true, orientation: 3 }))).toBe(3);
  });
});

describe('PNG', () => {
  test('text, time, Exif and trailing data go; colour chunks stay', () => {
    const src = png({ text: true, time: true, exif: true, icc: true, trailer: [...Buffer.from(GPS_TEXT)] });
    const out = stripMetadata('png', src)!;
    expect(bytesContain(out, GPS_TEXT)).toBe(false);
    for (const t of ['tEXt', 'tIME', 'eXIf']) expect(bytesContain(out, t)).toBe(false);
    for (const t of ['iCCP', 'gAMA', 'IDAT', 'IEND']) expect(bytesContain(out, t)).toBe(true);
    expect(readDimensions('png', out)).toEqual([4, 4]);
  });
  test('a PNG with no IEND is not passed through', () => {
    expect(stripMetadata('png', png().subarray(0, 50))).toBeNull();
  });
});

describe('WebP', () => {
  test('EXIF and XMP chunks go, flags and RIFF size are fixed', () => {
    const src = webp({ exif: true, xmp: true, icc: true });
    const out = stripMetadata('webp', src)!;
    expect(bytesContain(out, GPS_TEXT)).toBe(false);
    expect(bytesContain(out, 'EXIF')).toBe(false);
    expect(bytesContain(out, 'ICCP')).toBe(true);
    const dv = new DataView(out.buffer, out.byteOffset, out.byteLength);
    expect(dv.getUint32(4, true)).toBe(out.length - 8);
    expect(out[20]).toBe(0x20); // VP8X flags: only ICC left
  });
  test('a simple WebP is unchanged', () => {
    const src = webp();
    expect(stripMetadata('webp', src)).toEqual(src);
  });
});

describe('AVIF', () => {
  test('without Exif or XMP it passes through unchanged', () => {
    const src = avif();
    expect(stripMetadata('avif', src)).toEqual(src);
  });
  test('with an Exif item, an XMP item or garbage it is not passed through', () => {
    expect(stripMetadata('avif', avif({ exif: true }))).toBeNull();
    expect(stripMetadata('avif', avif({ xmp: true }))).toBeNull();
    expect(stripMetadata('avif', new Uint8Array(40))).toBeNull();
    expect(stripMetadata('avif', avif().subarray(0, 30))).toBeNull();
  });
});

test('hasIccProfile', () => {
  expect(hasIccProfile('jpeg', jpeg({ icc: true }))).toBe(true);
  expect(hasIccProfile('jpeg', jpeg())).toBe(false);
  expect(hasIccProfile('png', png({ icc: true }))).toBe(true);
  expect(hasIccProfile('png', png())).toBe(false);
  expect(hasIccProfile('avif', avif({ prof: true }))).toBe(true);
  expect(hasIccProfile('avif', avif())).toBe(false);
});

describe('dimensions from the header', () => {
  test('every format', () => {
    expect(readDimensions('jpeg', jpeg({ width: 300, height: 200 }))).toEqual([300, 200]);
    expect(readDimensions('png', png({ width: 640, height: 480 }))).toEqual([640, 480]);
    expect(readDimensions('webp', webp({ vp8x: true }))).toEqual([10, 10]);
    expect(readDimensions('avif', avif())).toEqual([4, 4]);
    const gif = new Uint8Array([...Buffer.from('GIF89a'), 5, 0, 7, 0]);
    expect(readDimensions('gif', gif)).toEqual([5, 7]);
    const bmp = new Uint8Array(30); bmp[0] = 0x42; bmp[1] = 0x4d; bmp[14] = 40; bmp[18] = 9; bmp[22] = 3;
    expect(readDimensions('bmp', bmp)).toEqual([9, 3]);
    const tiff = new Uint8Array(40);
    tiff.set([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 2, 0, 0, 1, 3, 0, 1, 0, 0, 0, 12, 0, 0, 0, 1, 1, 3, 0, 1, 0, 0, 0, 34, 0, 0, 0]);
    expect(readDimensions('tiff', tiff)).toEqual([12, 34]);
  });
  test('refuses above 200 megapixels, with a plain message', () => {
    expect(MAX_PIXELS).toBe(200_000_000);
    const msg = tooLarge('png', png({ width: 20_000, height: 20_000 }));
    expect(msg).toMatch(/400 megapixels/);
    expect(tooLarge('png', png({ width: 10_000, height: 10_000 }))).toBeNull(); // exactly 100 MP
    expect(tooLarge('jpeg', new Uint8Array(3))).toBeNull();
  });
});
