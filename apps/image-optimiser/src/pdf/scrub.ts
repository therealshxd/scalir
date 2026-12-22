// Looking inside a PDF as pdf-lib reads it: every object, which of them can be reached from the
// file's root, and what each one is for (page content, title, tag, form field, bookmark and so on).
// The hidden-details tool and redaction both use this to find and to clean, and the redaction
// check uses it to look again at the saved file.
import {
  PDFArray, PDFDict, PDFHexString, PDFInvalidObject, PDFName, PDFRawStream, PDFRef, PDFStream, PDFString, decodePDFRawStream,
  type PDFContext, type PDFObject,
} from '@cantoo/pdf-lib';

export const N = (s: string) => PDFName.of(s);

/** What a part of the file is for. This is what "where it was found" is made of. */
export type Place =
  | 'page-text' | 'page-content' | 'page-resources' | 'title' | 'properties' | 'xmp' | 'tag' | 'form-field' | 'form-appearance'
  | 'xfa' | 'bookmark' | 'annotation' | 'attachment-name' | 'attachment-content' | 'javascript' | 'named-destination'
  | 'layer' | 'thumbnail' | 'app-data' | 'other' | 'unused-object' | 'file-bytes';

export type Role = 'page' | 'page-content' | 'page-resources' | 'properties' | 'xmp' | 'tag' | 'form-field' | 'xfa'
  | 'bookmark' | 'annotation' | 'attachment' | 'attachment-content' | 'javascript' | 'named-destination' | 'layer'
  | 'thumbnail' | 'app-data' | 'other' | 'unused';

export interface RoleInfo { role: Role; page?: number }

const isStr = (o: unknown): o is PDFString | PDFHexString => o instanceof PDFString || o instanceof PDFHexString;

/** The text of a PDF string (PDFDocEncoding, UTF-16 or UTF-8 as marked), or undefined for others. */
export function stringText(o: unknown): string | undefined {
  if (!isStr(o)) return undefined;
  try { return o.decodeText(); } catch { return undefined; }
}

/** The bytes of a string as stored, without decoding. */
export function stringBytes(o: PDFString | PDFHexString): Uint8Array {
  try { return o.asBytes(); } catch { return new Uint8Array(0); }
}

/** A stream's bytes with its filters undone. Null when a filter is one pdf-lib cannot undo. */
export function streamBytes(s: PDFStream): Uint8Array | null {
  if (!(s instanceof PDFRawStream)) {
    try { return s.getContents(); } catch { return null; }
  }
  try {
    return decodePDFRawStream(s).decode();
  } catch {
    // An image or other binary filter. Only a stream with no encryption layer is readable as stored.
    return s.transform ? null : s.contents;
  }
}

export const isImage = (s: PDFStream) => s.dict.get(N('Subtype')) === N('Image');

/** The dictionary of a dictionary or a stream. */
export function dictOf(ctx: PDFContext, o: PDFObject | undefined): PDFDict | undefined {
  const v = o instanceof PDFRef ? ctx.lookup(o) : o;
  if (v instanceof PDFDict) return v;
  if (v instanceof PDFStream) return v.dict;
  return undefined;
}

export const arrayOf = (ctx: PDFContext, o: PDFObject | undefined): PDFArray | undefined => {
  const v = o instanceof PDFRef ? ctx.lookup(o) : o;
  return v instanceof PDFArray ? v : undefined;
};

/** The objects directly inside this one, as they are stored (references are not followed). */
function* inside(o: PDFObject): Generator<PDFObject> {
  if (o instanceof PDFDict) for (const [, v] of o.entries()) yield v;
  else if (o instanceof PDFArray) for (let i = 0; i < o.size(); i++) yield o.get(i);
  else if (o instanceof PDFStream) for (const [, v] of o.dict.entries()) yield v;
}

/** Object numbers that can be reached from the file's root, information and encryption entries. */
export function reachable(ctx: PDFContext): Set<number> {
  const seen = new Set<number>();
  const stack: PDFObject[] = [];
  for (const r of [ctx.trailerInfo.Root, ctx.trailerInfo.Info, ctx.trailerInfo.Encrypt]) if (r) stack.push(r);
  while (stack.length) {
    const o = stack.pop()!;
    if (o instanceof PDFRef) {
      if (seen.has(o.objectNumber)) continue;
      seen.add(o.objectNumber);
      const v = ctx.lookup(o);
      if (v) stack.push(v);
    } else {
      for (const c of inside(o)) stack.push(c);
    }
  }
  return seen;
}

/** The cross-reference and packed-object streams of a file that was read: structure of the old file, rebuilt on save. */
export function isStructural(o: PDFObject): boolean {
  if (o instanceof PDFRawStream) {
    const t = o.dict.get(N('Type'));
    return t === N('XRef') || t === N('ObjStm');
  }
  if (o instanceof PDFInvalidObject) {
    // A cross-reference stream of an encrypted file, which the reader could not decrypt as an object.
    // pdf-lib keeps the bytes of an object it could not read in a private field.
    const data = (o as unknown as { data: Uint8Array }).data;
    let head = '';
    for (let i = 0; i < Math.min(600, data.length); i++) head += String.fromCharCode(data[i]);
    return /\/Type\s*\/XRef/.test(head);
  }
  return false;
}

/** Removes the old file's cross-reference and packed-object streams, which are written again on save. */
export function dropStructural(ctx: PDFContext): number {
  let n = 0;
  for (const [ref, o] of ctx.enumerateIndirectObjects()) if (isStructural(o)) { ctx.delete(ref); n++; }
  return n;
}

/** Removes every object that nothing points to: leftovers of earlier saves and of editing. */
export function dropUnreachable(ctx: PDFContext): number {
  const keep = reachable(ctx);
  let n = 0;
  for (const [ref] of ctx.enumerateIndirectObjects()) {
    if (!keep.has(ref.objectNumber)) { ctx.delete(ref); n++; }
  }
  return n;
}

/** The pages in reading order, each with its reference and dictionary. */
export function pageDicts(ctx: PDFContext): { ref: PDFRef | undefined; dict: PDFDict }[] {
  const out: { ref: PDFRef | undefined; dict: PDFDict }[] = [];
  const root = dictOf(ctx, ctx.trailerInfo.Root);
  const top = root?.get(N('Pages'));
  const seen = new Set<unknown>();
  const walk = (node: PDFObject | undefined) => {
    const ref = node instanceof PDFRef ? node : undefined;
    const d = dictOf(ctx, node);
    if (!d || seen.has(d)) return;
    seen.add(d);
    const kids = arrayOf(ctx, d.get(N('Kids')));
    if (kids && d.get(N('Type')) !== N('Page')) for (let i = 0; i < kids.size(); i++) walk(kids.get(i));
    else out.push({ ref, dict: d });
  };
  walk(top);
  return out;
}

// ---- What each object is for ----

const ANNOT_ROLE = (ctx: PDFContext, d: PDFDict): Role => {
  const t = d.get(N('Subtype'));
  if (t === N('Widget')) return 'form-field';
  if (t === N('FileAttachment')) return 'attachment';
  void ctx;
  return 'annotation';
};

/**
 * Gives each object the role of the first part of the file that reaches it, most specific first:
 * a page's own content, then its notes and form widgets, then the document-level parts. Objects
 * that nothing reaches are 'unused'.
 */
export function assignRoles(ctx: PDFContext): Map<number, RoleInfo> {
  const roles = new Map<number, RoleInfo>();
  const label = (start: PDFObject | undefined, pick: (o: PDFObject) => RoleInfo | null, role: RoleInfo) => {
    if (!start) return;
    const stack: PDFObject[] = [start];
    while (stack.length) {
      const o = stack.pop()!;
      if (o instanceof PDFRef) {
        if (roles.has(o.objectNumber)) continue;
        const v = ctx.lookup(o);
        roles.set(o.objectNumber, (v && pick(v)) || role);
        if (v) stack.push(v);
      } else {
        for (const c of inside(o)) stack.push(c);
      }
    }
  };
  const same = () => null;

  const root = ctx.trailerInfo.Root;
  const rootDict = dictOf(ctx, root);
  if (root instanceof PDFRef) roles.set(root.objectNumber, { role: 'other' });

  const pages = pageDicts(ctx);
  // Page tree nodes and page dictionaries are labelled by themselves first, so nothing that points
  // at a page (a tag, a bookmark, a link) goes on to label the page's content.
  const mark = (node: PDFObject | undefined, seen = new Set<unknown>()) => {
    const d = dictOf(ctx, node);
    if (!d || seen.has(d)) return;
    seen.add(d);
    if (node instanceof PDFRef && !roles.has(node.objectNumber)) roles.set(node.objectNumber, { role: 'other' });
    const kids = arrayOf(ctx, d.get(N('Kids')));
    if (kids && d.get(N('Type')) !== N('Page')) for (let i = 0; i < kids.size(); i++) mark(kids.get(i), seen);
  };
  if (rootDict) mark(rootDict.get(N('Pages')));
  pages.forEach((p, i) => { if (p.ref) roles.set(p.ref.objectNumber, { role: 'page', page: i }); });

  pages.forEach(({ dict }, i) => {
    label(dict.get(N('Contents')), same, { role: 'page-content', page: i });
    label(dict.get(N('Resources')), (v) => (v instanceof PDFStream && v.dict.get(N('Subtype')) === N('Form') ? { role: 'page-content', page: i } : null), { role: 'page-resources', page: i });
    const annots = arrayOf(ctx, dict.get(N('Annots')));
    if (annots) {
      for (let k = 0; k < annots.size(); k++) {
        const a = annots.get(k);
        const ad = dictOf(ctx, a);
        label(a, (v) => (v instanceof PDFStream && v.dict.get(N('Type')) === N('EmbeddedFile') ? { role: 'attachment-content', page: i } : null),
          { role: ad ? ANNOT_ROLE(ctx, ad) : 'annotation', page: i });
      }
    }
    label(dict.get(N('Thumb')), same, { role: 'thumbnail', page: i });
    label(dict.get(N('PieceInfo')), same, { role: 'app-data', page: i });
    label(dict.get(N('LastModified')), same, { role: 'app-data', page: i });
    label(dict.get(N('Metadata')), same, { role: 'xmp', page: i });
    label(dict.get(N('AA')), same, { role: 'javascript', page: i });
  });

  if (rootDict) {
    const names = dictOf(ctx, rootDict.get(N('Names')));
    const form = dictOf(ctx, rootDict.get(N('AcroForm')));
    label(rootDict.get(N('Metadata')), same, { role: 'xmp' });
    if (form) label(form.get(N('XFA')), same, { role: 'xfa' });
    label(rootDict.get(N('Outlines')), same, { role: 'bookmark' });
    label(rootDict.get(N('StructTreeRoot')), same, { role: 'tag' });
    label(rootDict.get(N('AcroForm')), same, { role: 'form-field' });
    if (names) {
      label(names.get(N('EmbeddedFiles')), (v) => (v instanceof PDFStream ? { role: 'attachment-content' } : null), { role: 'attachment' });
      label(names.get(N('JavaScript')), same, { role: 'javascript' });
      for (const [k, v] of names.entries()) {
        if (k !== N('EmbeddedFiles') && k !== N('JavaScript')) label(v, same, { role: 'named-destination' });
      }
    }
    label(rootDict.get(N('AF')), (v) => (v instanceof PDFStream ? { role: 'attachment-content' } : null), { role: 'attachment' });
    label(rootDict.get(N('Dests')), same, { role: 'named-destination' });
    label(rootDict.get(N('OpenAction')), same, { role: 'javascript' });
    label(rootDict.get(N('AA')), same, { role: 'javascript' });
    label(rootDict.get(N('OCProperties')), same, { role: 'layer' });
    label(rootDict.get(N('PieceInfo')), same, { role: 'app-data' });
  }
  label(ctx.trailerInfo.Info, same, { role: 'properties' });
  // Whatever else can be reached is 'other'; the rest is left over from earlier saves or edits.
  const reach = reachable(ctx);
  for (const [ref] of ctx.enumerateIndirectObjects()) {
    if (!roles.has(ref.objectNumber)) roles.set(ref.objectNumber, { role: reach.has(ref.objectNumber) ? 'other' : 'unused' });
  }
  return roles;
}

// ---- Editing in place ----

/** One value inside an object, with what is needed to replace or remove it. */
export interface Slot {
  value: PDFObject;
  /** The dictionary key it is stored under, when it is in a dictionary. */
  key?: string;
  /** The dictionary or array it is in, undefined when the whole indirect object is the value. */
  parent?: PDFDict | PDFArray;
  index?: number;
  replace(v: PDFObject): void;
  remove(): void;
}

/** Every value stored directly inside an indirect object, at any depth, references left alone. */
export function slotsOf(ctx: PDFContext, ref: PDFRef, obj: PDFObject): Slot[] {
  const out: Slot[] = [];
  const visit = (o: PDFObject, depth: number) => {
    if (depth > 24) return;
    const container = o instanceof PDFStream ? o.dict : o;
    if (container instanceof PDFDict) {
      for (const [k, v] of container.entries()) {
        const key = k.decodeText();
        if (v instanceof PDFRef) continue;
        out.push({ value: v, key, parent: container, replace: (n) => container.set(k, n), remove: () => { container.delete(k); } });
        visit(v, depth + 1);
      }
    } else if (container instanceof PDFArray) {
      for (let i = 0; i < container.size(); i++) {
        const v = container.get(i);
        if (v instanceof PDFRef) continue;
        out.push({ value: v, parent: container, index: i, replace: (n) => container.set(i, n), remove: () => container.set(i, N('Removed')) });
        visit(v, depth + 1);
      }
    }
  };
  out.push({ value: obj, replace: (n) => ctx.assign(ref, n), remove: () => ctx.delete(ref) });
  visit(obj, 0);
  return out;
}
