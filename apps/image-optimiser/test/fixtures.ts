// Image files built in code, so no real photo (and no real location) is ever committed.
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const u32be = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const u32le = (n: number) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];

export const GPS_TEXT = 'GPS-52.5200N-13.4050E';

/** An Exif APP1 segment carrying the orientation, a camera name and a GPS marker string. */
export function exifSegment(orientation = 1): number[] {
  const text = ascii(`Canon ${GPS_TEXT}\0`);
  // Big-endian TIFF: IFD0 with Orientation and Make (an ASCII value stored after the IFD).
  const ifdAt = 8;
  const dataAt = ifdAt + 2 + 2 * 12 + 4;
  const body = [
    ...ascii('Exif\0\0'), 0x4d, 0x4d, 0, 0x2a, ...u32be(ifdAt),
    0, 2,
    0x01, 0x12, 0, 3, ...u32be(1), 0, orientation, 0, 0,
    0x01, 0x0f, 0, 2, ...u32be(text.length), ...u32be(dataAt),
    ...u32be(0),
    ...text,
  ];
  const len = body.length + 2;
  return [0xff, 0xe1, len >> 8, len & 255, ...body];
}

const seg = (marker: number, data: number[]) => [0xff, marker, (data.length + 2) >> 8, (data.length + 2) & 255, ...data];

export interface JpegOptions {
  exif?: boolean; orientation?: number; xmp?: boolean; comment?: string; icc?: boolean;
  trailer?: number[]; pad?: number; width?: number; height?: number; badExif?: boolean;
}

/** A structurally valid JPEG (headers and a few scan bytes; not decodable, which the tests don't need). */
export function jpeg(o: JpegOptions = {}): Uint8Array<ArrayBuffer> {
  const out: number[] = [0xff, 0xd8, ...seg(0xe0, [...ascii('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0])];
  if (o.exif) out.push(...exifSegment(o.orientation ?? 1));
  if (o.badExif) out.push(...seg(0xe1, [...ascii('Exif\0\0'), 0x49, 0x49, 0x2a, 0, 0xff, 0xff, 0xff, 0x7f]));
  if (o.xmp) out.push(...seg(0xe1, ascii(`http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>${GPS_TEXT}</x:xmpmeta>`)));
  if (o.icc) out.push(...seg(0xe2, [...ascii('ICC_PROFILE\0'), 1, 1, 9, 9, 9]));
  if (o.comment) out.push(...seg(0xfe, ascii(o.comment)));
  if (o.pad) out.push(...seg(0xe2, [...ascii('ICC_PROFILE\0'), ...new Array(o.pad).fill(7)])); // kept by the stripper
  out.push(...seg(0xdb, [0, ...new Array(64).fill(8)]));
  out.push(...seg(0xc0, [8, (o.height ?? 10) >> 8, (o.height ?? 10) & 255, (o.width ?? 10) >> 8, (o.width ?? 10) & 255, 1, 1, 0x11, 0]));
  out.push(...seg(0xda, [1, 1, 0, 0, 63, 0]), 0x12, 0xff, 0x00, 0x34, 0xff, 0xd9);
  if (o.trailer) out.push(...o.trailer);
  return new Uint8Array(out);
}

const crc = () => [0, 0, 0, 0]; // the stripper never checks CRCs
const chunk = (type: string, data: number[]) => [...u32be(data.length), ...ascii(type), ...data, ...crc()];

export interface PngOptions { text?: boolean; time?: boolean; exif?: boolean; icc?: boolean; trailer?: number[]; width?: number; height?: number }

export function png(o: PngOptions = {}): Uint8Array<ArrayBuffer> {
  const out: number[] = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  out.push(...chunk('IHDR', [...u32be(o.width ?? 4), ...u32be(o.height ?? 4), 8, 6, 0, 0, 0]));
  if (o.icc) out.push(...chunk('iCCP', [...ascii('sRGB\0'), 0, 1, 2, 3]));
  out.push(...chunk('gAMA', u32be(45455)));
  if (o.text) out.push(...chunk('tEXt', ascii(`Location\0${GPS_TEXT}`)));
  if (o.time) out.push(...chunk('tIME', [7, 232, 1, 1, 0, 0, 0]));
  if (o.exif) out.push(...chunk('eXIf', ascii(`MM${GPS_TEXT}`)));
  out.push(...chunk('IDAT', [1, 2, 3, 4]), ...chunk('IEND', []));
  if (o.trailer) out.push(...o.trailer);
  return new Uint8Array(out);
}

export function webp(o: { exif?: boolean; xmp?: boolean; icc?: boolean; vp8x?: boolean } = {}): Uint8Array<ArrayBuffer> {
  const ck = (type: string, data: number[]) => [...ascii(type), ...u32le(data.length), ...data, ...(data.length & 1 ? [0] : [])];
  const body: number[] = [...ascii('WEBP')];
  const extended = o.vp8x ?? !!(o.exif || o.xmp || o.icc);
  if (extended) {
    const flags = (o.icc ? 0x20 : 0) | (o.exif ? 0x08 : 0) | (o.xmp ? 0x04 : 0);
    body.push(...ck('VP8X', [flags, 0, 0, 0, 9, 0, 0, 9, 0, 0]));
  }
  if (o.icc) body.push(...ck('ICCP', [1, 2, 3, 4]));
  body.push(...ck('VP8 ', [0x30, 0x01, 0x00, 0x9d, 0x01, 0x2a, 10, 0, 10, 0, 1, 2, 3]));
  if (o.exif) body.push(...ck('EXIF', ascii(`MM\0*${GPS_TEXT}`)));
  if (o.xmp) body.push(...ck('XMP ', ascii(`<x:xmpmeta>${GPS_TEXT}</x:xmpmeta>`)));
  return new Uint8Array([...ascii('RIFF'), ...u32le(body.length), ...body]);
}

const box = (type: string, data: number[]) => [...u32be(8 + data.length), ...ascii(type), ...data];

/** An AVIF with the boxes that matter here: items listed in meta > iinf, and optionally a colr property. */
export function avif(o: { exif?: boolean; xmp?: boolean; prof?: boolean } = {}): Uint8Array<ArrayBuffer> {
  const infe = (id: number, type: string, extra: number[] = []) =>
    box('infe', [2, 0, 0, 0, 0, id, 0, 0, ...ascii(type), 0, ...extra]);
  const items = [infe(1, 'av01')];
  if (o.exif) items.push(infe(2, 'Exif'));
  if (o.xmp) items.push(infe(3, 'mime', [...ascii('application/rdf+xml'), 0]));
  const iinf = box('iinf', [0, 0, 0, 0, 0, items.length, ...items.flat()]);
  const colr = box('colr', [...ascii(o.prof ? 'prof' : 'nclx'), 1, 2, 3]);
  const ispe = box('ispe', [0, 0, 0, 0, ...u32be(4), ...u32be(4)]);
  const iprp = box('iprp', box('ipco', [...ispe, ...colr]));
  const meta = box('meta', [0, 0, 0, 0, ...iinf, ...iprp]);
  return new Uint8Array([...box('ftyp', [...ascii('avif'), 0, 0, 0, 0, ...ascii('avif')]), ...meta, ...box('mdat', [1, 2, 3, 4])]);
}

export function bytesContain(bytes: Uint8Array, text: string): boolean {
  return Buffer.from(bytes).includes(Buffer.from(text, 'latin1'));
}

/** A structurally valid JPEG of exactly `size` bytes with no metadata (padding sits in a kept ICC segment). */
export function jpegOfSize(size: number): Uint8Array<ArrayBuffer> {
  return jpeg({ pad: size - jpeg().length - 16 });
}
