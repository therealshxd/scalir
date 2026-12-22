// Taking hidden layers (optional content groups that are switched off) out of a PDF, content and
// all. Switching them on would show what the author hid, so the content is removed instead: the
// marked-content blocks of a page that belong to a hidden layer, the pictures and forms drawn
// from a hidden layer, and notes that belong to one.
import { PDFArray, PDFDict, PDFName, PDFRef, PDFStream, type PDFContext, type PDFObject } from '@cantoo/pdf-lib';
import { zlibSync } from 'fflate';
import { PDFRawStream } from '@cantoo/pdf-lib';
import { N, arrayOf, dictOf, isImage, pageDicts, streamBytes } from './scrub';

const DELIM = new Set([' ', '\t', '\r', '\n', '\f', '\0', '(', ')', '<', '>', '[', ']', '{', '}', '/', '%']);
const WHITE = new Set([' ', '\t', '\r', '\n', '\f', '\0']);
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)$/;

/** The end of the string, hex string, dictionary or array that starts at `i`. -1 when it does not end. */
function skipObject(s: string, i: number): number {
  const c = s[i];
  if (c === '(') {
    let depth = 1, j = i + 1;
    while (j < s.length) {
      const d = s[j];
      if (d === '\\') { j += 2; continue; }
      if (d === '(') depth++;
      else if (d === ')' && --depth === 0) return j + 1;
      j++;
    }
    return -1;
  }
  if (c === '<' && s[i + 1] === '<') {
    let j = i + 2;
    while (j < s.length) {
      if (s[j] === '>' && s[j + 1] === '>') return j + 2;
      if (s[j] === '(' || s[j] === '[' || (s[j] === '<')) { j = skipObject(s, j); if (j < 0) return -1; continue; }
      j++;
    }
    return -1;
  }
  if (c === '<') { const e = s.indexOf('>', i); return e < 0 ? -1 : e + 1; }
  if (c === '[') {
    let j = i + 1;
    while (j < s.length) {
      if (s[j] === ']') return j + 1;
      if (s[j] === '(' || s[j] === '[' || s[j] === '<') { j = skipObject(s, j); if (j < 0) return -1; continue; }
      j++;
    }
    return -1;
  }
  return -1;
}

/**
 * The content with every marked-content block of a hidden property (/OC /Name BDC ... EMC) and every
 * `/Name Do` of a hidden object taken out. Null when the content cannot be read with certainty (an
 * unbalanced block, say), and then nothing is changed.
 */
export function stripHiddenContent(src: string, hiddenProps: Set<string>, hiddenXObjects: Set<string>): { text: string; removed: number } | null {
  const cuts: [number, number][] = [];
  const stack: { hidden: boolean; start: number }[] = [];
  let operands: { text: string; start: number }[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (WHITE.has(c)) { i++; continue; }
    if (c === '%') { while (i < src.length && src[i] !== '\n' && src[i] !== '\r') i++; continue; }
    const start = i;
    if (c === '(' || c === '[' || c === '<') {
      i = skipObject(src, i);
      if (i < 0) return null;
      operands.push({ text: src.slice(start, i), start });
      continue;
    }
    if (c === '>' || c === ']' || c === ')' || c === '{' || c === '}') { i++; continue; }
    i++;
    while (i < src.length && !DELIM.has(src[i])) i++;
    // A name keeps its slash: the next characters up to a delimiter are its text.
    const text = src.slice(start, i);
    if (c === '/' || NUMBER.test(text) || text === 'true' || text === 'false' || text === 'null') { operands.push({ text, start }); continue; }

    switch (text) {
      case 'BI': {
        const id = src.slice(i).search(/\sID[\s]/);
        if (id < 0) return null;
        let j = i + id + 4;
        // The data ends at an EI that has white space around it; inline images are short.
        for (;;) {
          const e = src.indexOf('EI', j);
          if (e < 0) return null;
          if (WHITE.has(src[e - 1] ?? ' ') && (e + 2 >= src.length || WHITE.has(src[e + 2]))) { i = e + 2; break; }
          j = e + 2;
        }
        break;
      }
      case 'BDC': {
        const tag = operands[0]?.text, prop = operands[1]?.text;
        const hidden = tag === '/OC' && !!prop && prop.startsWith('/') && hiddenProps.has(prop.slice(1));
        stack.push({ hidden, start: operands[0]?.start ?? start });
        break;
      }
      case 'BMC': stack.push({ hidden: false, start }); break;
      case 'EMC': {
        const top = stack.pop();
        if (!top) return null;
        if (top.hidden && !stack.some((b) => b.hidden)) cuts.push([top.start, i]);
        break;
      }
      case 'Do': {
        const name = operands[operands.length - 1];
        if (name && name.text.startsWith('/') && hiddenXObjects.has(name.text.slice(1)) && !stack.some((b) => b.hidden)) cuts.push([name.start, i]);
        break;
      }
    }
    operands = [];
  }
  if (stack.length) return null;
  if (!cuts.length) return { text: src, removed: 0 };
  cuts.sort((a, b) => a[0] - b[0]);
  let out = '', at = 0;
  for (const [a, b] of cuts) {
    if (a < at) continue;
    out += src.slice(at, a) + '\n';
    at = b;
  }
  out += src.slice(at);
  return { text: out, removed: cuts.length };
}

const latin = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return s; };
const fromLatin = (s: string) => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; };

/** Whether an optional-content reference (a group, or a membership dictionary of groups) is hidden. */
export function isHiddenOc(ctx: PDFContext, oc: PDFObject | undefined, hidden: Set<number>): boolean {
  if (!oc) return false;
  if (oc instanceof PDFRef && hidden.has(oc.objectNumber)) return true;
  const d = dictOf(ctx, oc);
  if (!d || d.get(N('Type')) !== N('OCMD')) return false;
  const g = d.get(N('OCGs'));
  const list = g instanceof PDFRef && !(ctx.lookup(g) instanceof PDFArray) ? [g] : [...(function* () { const a = arrayOf(ctx, g); if (a) for (let i = 0; i < a.size(); i++) yield a.get(i); })()];
  return list.length > 0 && list.every((r) => r instanceof PDFRef && hidden.has(r.objectNumber));
}

/** Removes the content of hidden layers from every page, form and note. Returns whether all of it could be read. */
export function removeHiddenLayerContent(ctx: PDFContext, hidden: Set<number>): { complete: boolean; removed: number } {
  let complete = true, removed = 0;
  // Resource entries that point at hidden things; they are deleted once all of the content is read.
  const entries: { d: PDFDict; key: PDFName }[] = [];

  const namesIn = (res: PDFDict | undefined) => {
    const props = new Set<string>(), xobj = new Set<string>();
    const p = dictOf(ctx, res?.get(N('Properties')));
    if (p) for (const [k, v] of p.entries()) if (isHiddenOc(ctx, v, hidden)) { props.add(k.decodeText()); entries.push({ d: p, key: k }); }
    const x = dictOf(ctx, res?.get(N('XObject')));
    if (x) for (const [k, v] of x.entries()) {
      const target = v instanceof PDFRef ? ctx.lookup(v) : v;
      const oc = target instanceof PDFStream ? target.dict.get(N('OC')) : undefined;
      if (isHiddenOc(ctx, oc, hidden)) { xobj.add(k.decodeText()); entries.push({ d: x, key: k }); }
    }
    return { props, xobj };
  };
  const flate = (text: string, base?: PDFDict) => {
    const dict = base ? base.clone(ctx) : ctx.obj({});
    dict.set(N('Filter'), N('FlateDecode'));
    dict.delete(N('DecodeParms'));
    const z = zlibSync(fromLatin(text), { level: 6 });
    dict.set(N('Length'), ctx.obj(z.length));
    return PDFRawStream.of(dict, z);
  };

  for (const { dict } of pageDicts(ctx)) {
    const { props, xobj } = namesIn(dictOf(ctx, dict.get(N('Resources'))));
    if (props.size || xobj.size) {
      const c = dict.get(N('Contents'));
      const parts: PDFObject[] = [];
      const arr = arrayOf(ctx, c);
      if (arr) for (let i = 0; i < arr.size(); i++) parts.push(arr.get(i));
      else if (c) parts.push(c);
      const bytes: string[] = [];
      let readable = true;
      for (const part of parts) {
        const s = part instanceof PDFRef ? ctx.lookup(part) : part;
        const b = s instanceof PDFStream ? streamBytes(s) : null;
        if (!b) { readable = false; break; }
        bytes.push(latin(b));
      }
      if (!readable) complete = false;
      else {
        const done = stripHiddenContent(bytes.join('\n'), props, xobj);
        if (!done) complete = false;
        else if (done.removed) {
          dict.set(N('Contents'), ctx.register(flate(done.text)));
          removed += done.removed;
        }
      }
    }
    // Notes that belong to a hidden layer.
    const annots = arrayOf(ctx, dict.get(N('Annots')));
    if (annots) for (let i = annots.size() - 1; i >= 0; i--) {
      const a = dictOf(ctx, annots.get(i));
      if (a && isHiddenOc(ctx, a.get(N('OC')), hidden)) { annots.remove(i); removed++; }
    }
  }
  // Forms drawn on a page (and inside other forms) have their own resources.
  for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFStream) || isImage(obj) || obj.dict.get(N('Subtype')) !== N('Form')) continue;
    const { props, xobj } = namesIn(dictOf(ctx, obj.dict.get(N('Resources'))));
    if (!props.size && !xobj.size) continue;
    const b = streamBytes(obj);
    if (!b) { complete = false; continue; }
    const done = stripHiddenContent(latin(b), props, xobj);
    if (!done) { complete = false; continue; }
    if (done.removed) { ctx.assign(ref, flate(done.text, obj.dict)); removed += done.removed; }
  }
  if (complete) for (const { d, key } of entries) d.delete(key);
  return { complete, removed };
}

/** The same array with every reference in the set taken out, at any depth. */
export function dropRefs(ctx: PDFContext, a: PDFArray | undefined, gone: Set<number>): void {
  if (!a) return;
  for (let i = a.size() - 1; i >= 0; i--) {
    const v = a.get(i);
    if (v instanceof PDFRef && gone.has(v.objectNumber)) a.remove(i);
    else {
      const inner = v instanceof PDFArray ? v : undefined;
      if (inner) dropRefs(ctx, inner, gone);
    }
  }
}

