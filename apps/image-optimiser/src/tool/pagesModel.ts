// Organise pages, the parts that need no browser: the document is a list of page references, and
// every edit is a function from one list to the next. The session (pagesSession.svelte.ts) holds
// the list, the history and the worker; this file is what the tests can check without either.
//
// A reference is "page 7 of file B, turned 90 degrees, with or without a cut before it". Nothing
// here touches a PDF: the engine only runs when the visitor saves.

export interface PageItem {
  /** Unique for the life of the session, so a card keeps its identity as it moves. */
  key: number;
  /** The file this page comes from (its id, not its place in the list). */
  file: number;
  /** Page of that file, from 0. */
  page: number;
  /** Extra turn in degrees, a multiple of 90, on top of the page's own. */
  rotate: number;
  /** A new part starts here, when the visitor saves as several PDFs. */
  cut: boolean;
}

export type Items = readonly PageItem[];
export type Keys = ReadonlySet<number>;

export const HISTORY_LIMIT = 100;

const turn = (deg: number) => ((((Math.round(deg / 90) * 90) % 360) + 360) % 360);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const pagesWord = (n: number) => plural(n, 'page');

// ---- Editing ----

export function rotateSelected(items: Items, sel: Keys, by: number): Items {
  return items.map((it) => (sel.has(it.key) ? { ...it, rotate: turn(it.rotate + by) } : it));
}

export function deleteSelected(items: Items, sel: Keys): Items {
  const out: PageItem[] = [];
  // A part that began on a deleted page now begins on the next page that is left.
  let carry = false;
  for (const it of items) {
    if (sel.has(it.key)) { carry ||= it.cut; continue; }
    out.push(carry && !it.cut ? { ...it, cut: true } : it);
    carry = false;
  }
  return out;
}

/** Moves the selection `by` places (negative is earlier). Each selected page passes one page that
 *  is not selected per step, and a page that has reached the end stays there. */
export function moveSelected(items: Items, sel: Keys, by: number): Items {
  const out = items.slice();
  const steps = Math.abs(by);
  for (let s = 0; s < steps; s++) {
    if (by > 0) {
      for (let i = out.length - 2; i >= 0; i--) if (sel.has(out[i].key) && !sel.has(out[i + 1].key)) [out[i], out[i + 1]] = [out[i + 1], out[i]];
    } else {
      for (let i = 1; i < out.length; i++) if (sel.has(out[i].key) && !sel.has(out[i - 1].key)) [out[i], out[i - 1]] = [out[i - 1], out[i]];
    }
  }
  return out;
}

/** The selection as one block, in its own order, at the start or the end. */
export function moveToEdge(items: Items, sel: Keys, edge: 'start' | 'end'): Items {
  const picked = items.filter((it) => sel.has(it.key));
  const rest = items.filter((it) => !sel.has(it.key));
  return edge === 'start' ? [...picked, ...rest] : [...rest, ...picked];
}

/** The selection as one block whose first page ends up as page `position` (counting from 1). */
export function moveToPosition(items: Items, sel: Keys, position: number): Items {
  const picked = items.filter((it) => sel.has(it.key));
  const rest = items.filter((it) => !sel.has(it.key));
  const at = Math.min(rest.length, Math.max(0, Math.round(position) - 1));
  return [...rest.slice(0, at), ...picked, ...rest.slice(at)];
}

/** A drop: the selection goes before the page `beforeKey` (or to the end for null). */
export function moveBefore(items: Items, sel: Keys, beforeKey: number | null): Items {
  const picked = items.filter((it) => sel.has(it.key));
  const rest = items.filter((it) => !sel.has(it.key));
  const at = beforeKey === null ? rest.length : rest.findIndex((it) => it.key === beforeKey);
  return at < 0 ? [...items] : [...rest.slice(0, at), ...picked, ...rest.slice(at)];
}

export const sameOrder = (a: Items, b: Items) => a.length === b.length && a.every((it, i) => it.key === b[i].key);

// ---- Cuts ----

export function setCut(items: Items, key: number, on: boolean): Items {
  return items.map((it) => (it.key === key ? { ...it, cut: on } : it));
}
export const clearCuts = (items: Items): Items => items.map((it) => (it.cut ? { ...it, cut: false } : it));

/** A new part every `n` pages. */
export function cutsEvery(items: Items, n: number): Items {
  const size = Math.max(1, Math.floor(n));
  return items.map((it, i) => ({ ...it, cut: i > 0 && i % size === 0 }));
}
/** A new part wherever the next page comes from another file. */
export function cutsPerFile(items: Items): Items {
  return items.map((it, i) => ({ ...it, cut: i > 0 && items[i - 1].file !== it.file }));
}
/** A cut after each of these pages, counted from 1 in the document as it is now. */
export function cutsAfter(items: Items, after: readonly number[]): Items {
  const at = new Set(after.filter((n) => Number.isInteger(n) && n >= 1 && n < items.length));
  return items.map((it, i) => ({ ...it, cut: i > 0 && at.has(i) }));
}

export interface Part { items: PageItem[]; first: number; last: number }

/** The parts the document is cut into: one when there are no cuts. `first` and `last` are the
 *  parts' pages counted from 1 in the document. */
export function partsOf(items: Items): Part[] {
  const parts: Part[] = [];
  items.forEach((it, i) => {
    if (i === 0 || it.cut) parts.push({ items: [], first: i + 1, last: i + 1 });
    const p = parts[parts.length - 1];
    p.items.push(it);
    p.last = i + 1;
  });
  return parts;
}

// ---- Words ----

export interface FileFacts { id: number; name: string }

/** What a card says to a screen reader. Parts that do not apply are left out. */
export function cardLabel(
  it: PageItem, position: number, total: number, file: FileFacts | undefined,
  o: { selected: boolean; showSource: boolean; partNo?: number },
): string {
  const parts = [`Page ${position} of ${total}.`];
  if (file && (o.showSource || it.page + 1 !== position)) parts.push(`From ${file.name}, page ${it.page + 1}.`);
  if (it.rotate) parts.push(`Turned ${it.rotate} degrees.`);
  if (o.selected) parts.push('Selected.');
  if (o.partNo && it.cut) parts.push(`Part ${o.partNo} starts here.`);
  return parts.join(' ');
}

/** The polite announcement after a move: where the pages are now. */
export function moveMessage(items: Items, sel: Keys): string {
  const at = items.flatMap((it, i) => (sel.has(it.key) ? [i + 1] : []));
  if (!at.length) return '';
  if (at.length === 1) return `Page moved to position ${at[0]} of ${items.length}.`;
  const contiguous = at[at.length - 1] - at[0] === at.length - 1;
  return `${at.length} pages moved. ${contiguous ? `They are now pages ${at[0]} to ${at[at.length - 1]}.` : `They are now at ${at.join(', ')}.`}`;
}

export const baseName = (name: string) => name.replace(/\.pdf$/i, '') || 'document';

/** A name the visitor typed, made safe to save under: no extension, no path characters. */
export function cleanName(raw: string): string {
  // eslint-disable-next-line no-control-regex
  return raw.trim().replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').slice(0, 120);
}

/** The name before the visitor edits it: `merged` for two files or more, else `{name}-edited`. */
export function defaultName(fileNames: readonly string[]): string {
  if (fileNames.length >= 2) return 'merged';
  return fileNames.length ? `${baseName(fileNames[0])}-edited` : 'pages';
}

export const partName = (name: string, n: number) => `${name}-part-${n}.pdf`;

/** `report-page-001.jpg`, numbered by the page's place in the new document. */
export function imageName(name: string, position: number, total: number, ext: string): string {
  return `${name}-page-${String(position).padStart(Math.max(3, String(total).length), '0')}.${ext}`;
}

/** Parses "3-7, 10" into the keys of those pages (counted from 1 in the document). */
export function keysForRange(items: Items, indexes: readonly number[]): Set<number> {
  return new Set(indexes.map((i) => items[i]?.key).filter((k): k is number => k !== undefined));
}

/** The whole document as one string: what "unsaved" compares. */
export const signature = (items: Items): string => items.map((it) => `${it.file}:${it.page}:${it.rotate}:${it.cut ? 1 : 0}`).join('|');
