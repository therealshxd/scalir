// Organise pages: the state behind the grid. The person edits one document made of page
// references (pagesModel.ts); nothing is rewritten until Download, so every edit is instant and
// undo is cheap. Files are read once for their page counts, thumbnails are drawn by the PDF worker
// only for the cards on screen, and the worker builds the new files when asked.
//
// This session has its own PDF worker, made when the first file arrives, so the compressor's
// worker is never held up by (or stopped for) page drawing.
import type { PdfWorkerRequest, PdfWorkerResponse } from '../lib/pdf.worker';
import type { PageSize } from '../pdf/render';
import type { BuildResult, PageRef, SourceFile } from '../pdf/organise';
import { REFUSAL_MESSAGES } from '../pdf/guard';
import type { PageImageFormat } from '../pdf/images';
import { parsePageRange } from '../pdf/pageRange';
import { isPdf, type PdfWorkerLike } from './pdfSession.svelte';
import {
  HISTORY_LIMIT, baseName, cleanName, clearCuts, cutsAfter, cutsEvery, cutsPerFile, defaultName, deleteSelected,
  imageName, keysForRange, moveBefore, moveMessage, moveSelected, moveToEdge, moveToPosition, pagesWord, partName,
  partsOf, rotateSelected, setCut, signature, type Items, type PageItem, type Part,
} from './pagesModel';

export type SaveAs = 'one' | 'several' | 'images';
export type Scope = 'all' | 'selected';
export type Zoom = 's' | 'm' | 'l';

export type FileStatus = 'reading' | 'ok' | 'password' | 'wrong-password' | 'damaged' | 'locked' | 'signed' | 'toobig' | 'toomany';

export interface PagesFile {
  id: number;
  name: string;
  size: number;
  pages: number;
  sizes: PageSize[];
  status: FileStatus;
  /** Why a file is not in the document, in plain words. */
  message: string;
  /** Signed, and the visitor chose to use it anyway. */
  signedOk: boolean;
}

export interface PagesNotice {
  text: string;
  kind: 'info' | 'warn' | 'error';
  actions?: { label: string; run: () => void }[];
  /** Goes by itself after this many milliseconds. */
  ms?: number;
}

export interface PagesDeps {
  createWorker: () => PdfWorkerLike;
  persist: boolean;
  /** The biggest PDF, and the biggest total, this device should take on. */
  maxBytes: number;
  /** The most pages this device can lay out at once. */
  maxPages: number;
  say: (n: PagesNotice | null) => void;
  /** A polite announcement for screen readers. */
  announce: (text: string) => void;
  track: (event: string, data?: Record<string, unknown>) => void;
}

export interface ImageSettings {
  format: PageImageFormat;
  /** The longest side in pixels, or null for the engine's own default. */
  longestSide: number | null;
  quality: number;
}

/** A file ready to save, in the shape the download helpers take. */
export interface OutFile { status: 'ok'; outName: string; outBytes: Uint8Array; outType: string }

export type BuildOutcome =
  | { ok: true; files: OutFile[]; pages: number; bytes: number; kept: string[]; lost: string[]; failedPages: number; zipName: string }
  | { ok: false; message: string };

interface Entry extends PagesFile {
  bytes: Uint8Array;
  password: string;
  dismissed: boolean;
}

interface Snap { label: string; items: Items; fileIds: number[] }

const SIZE_KEY = 'scalir:pages-size:v1';
const THUMB_MAX = 320;
const THUMB_BATCH = 24;
const THUMB_CACHE = 300;
export const MB = 1024 * 1024;

/** 1,500 pages on a phone or tablet, 5,000 elsewhere. A guess until a device test gives the number. */
export function defaultMaxPages(): number {
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return coarse ? 1500 : 5000;
}

function loadZoom(persist: boolean): Zoom {
  if (!persist) return 'm';
  try {
    const z = localStorage.getItem(SIZE_KEY);
    return z === 's' || z === 'm' || z === 'l' ? z : 'm';
  } catch { return 'm'; }
}

const fmt = (n: number) => n.toLocaleString('en-GB');

export function createPagesSession(deps: PagesDeps) {
  let entries = $state<Entry[]>([]);
  let states = $state<Snap[]>([{ label: '', items: [], fileIds: [] }]);
  let at = $state(0);
  let selected = $state<ReadonlySet<number>>(new Set());
  let anchor: number | null = null;
  let saveAs = $state<SaveAs>('one');
  let scope = $state<Scope>('all');
  let zoom = $state<Zoom>(loadZoom(deps.persist));
  let nameText = $state<string | null>(null);
  let reading = $state(0);
  let building = $state(false);
  let progress = $state<{ done: number; of: number } | null>(null);
  let baseline = $state('');
  let focusReq = $state<{ key: number | null; n: number }>({ key: null, n: 0 });
  let last = $state<{ kept: string[]; lost: string[]; name: string } | null>(null);
  let thumbs = $state<Record<string, { url: string | null; w: number; h: number }>>({});
  let askAgain = $state(false);

  // The screen gives the session its way to speak once it is on the page.
  let hooks = { say: deps.say, announce: deps.announce };

  let nextKey = 1;
  let nextId = 1;
  let nextReq = 0;
  let worker: PdfWorkerLike | null = null;
  const pending = new Set<() => void>();
  let gen = 0;

  const cur = $derived(states[at]);
  const items = $derived(cur.items);
  const fileById = (id: number) => entries.find((e) => e.id === id);
  const shownFiles = $derived(entries.filter((e) => !e.dismissed && (e.status !== 'ok' || cur.fileIds.includes(e.id))));
  const goodFiles = $derived(entries.filter((e) => e.status === 'ok' && cur.fileIds.includes(e.id)));
  const scoped = $derived<Items>(scope === 'selected' && selected.size ? items.filter((it) => selected.has(it.key)) : items);
  const parts = $derived<Part[]>(saveAs === 'several' ? partsOf(scoped) : [{ items: scoped.slice(), first: 1, last: scoped.length }]);
  const sourceNames = $derived(goodFiles.map((f) => f.name));
  const outName = $derived(nameText !== null ? (cleanName(nameText) || defaultName(sourceNames)) : defaultName(sourceNames));
  // An empty document has nothing to lose, whatever was there before.
  const dirty = $derived(items.length > 0 && signature(items) !== baseline);

  // ---- The worker ----
  function ensureWorker(): PdfWorkerLike {
    worker ??= deps.createWorker();
    return worker;
  }
  function stopWorker() {
    for (const stop of [...pending]) stop();
    worker?.terminate();
    worker = null;
  }

  /** One request. `part` gets every message of the request that is not its finished one. Null when
   *  the worker was stopped or failed. */
  function ask<K extends PdfWorkerRequest['kind']>(
    req: Omit<Extract<PdfWorkerRequest, { kind: K }>, 'id'>,
    part?: (m: PdfWorkerResponse) => void,
  ): Promise<Extract<PdfWorkerResponse, { kind: K }> | null> {
    const w = ensureWorker();
    const id = ++nextReq;
    return new Promise((resolve) => {
      const onMessage = (e: { data: PdfWorkerResponse }) => {
        if (e.data.id !== id) return;
        if (e.data.kind === req.kind || e.data.kind === 'failed') finish(e.data.kind === 'failed' ? null : (e.data as Extract<PdfWorkerResponse, { kind: K }>));
        else part?.(e.data);
      };
      const onError = () => finish(null);
      const finish = (v: Extract<PdfWorkerResponse, { kind: K }> | null) => {
        w.removeEventListener('message', onMessage);
        w.removeEventListener('error', onError);
        pending.delete(stop);
        resolve(v);
      };
      const stop = () => finish(null);
      pending.add(stop);
      w.addEventListener('message', onMessage);
      w.addEventListener('error', onError);
      w.postMessage({ ...req, id } as unknown as PdfWorkerRequest);
    });
  }

  // ---- History ----
  /** Lets go of the bytes of every file that no step of the history uses any more, and of files
   *  left out of the list, so removing and adding files does not hold memory without end. */
  const laidOut = new Set<number>();
  function release() {
    const used = new Set(states.flatMap((st) => st.fileIds));
    for (const e of entries) {
      if (!e.bytes.length) continue;
      // Only a file that was laid out and has left every step: one still being read is not yet in any.
      const gone = e.dismissed || (laidOut.has(e.id) && !used.has(e.id));
      if (gone) { e.bytes = new Uint8Array(0); e.password = ''; }
    }
  }

  function commit(label: string, next: Items, fileIds: number[] = cur.fileIds) {
    const kept = states.slice(0, at + 1);
    kept.push({ label, items: next, fileIds });
    const over = kept.length - (HISTORY_LIMIT + 1);
    if (over > 0) kept.splice(0, over);
    states = kept;
    at = kept.length - 1;
    release();
    // A selection never holds pages that are gone.
    if (selected.size) {
      const live = new Set(next.map((it) => it.key));
      const still = [...selected].filter((k) => live.has(k));
      if (still.length !== selected.size) selected = new Set(still);
    }
  }

  const editable = () => !building;
  const focusOn = (key: number | null) => { focusReq = { key, n: focusReq.n + 1 }; };

  // ---- Reading files ----
  const tooBigRow = (e: Entry, n: number) => {
    e.status = 'toobig';
    e.message = `This PDF is ${Math.round(e.size / MB)} MB, more than this device can safely work on (${Math.round(n / MB)} MB).` + (n < 400 * MB ? ' Try it on a computer.' : '');
  };

  async function readEntry(e: Entry): Promise<void> {
    const res = await ask<'info'>({ kind: 'info', bytes: e.bytes, password: e.password || undefined });
    const row = fileById(e.id);
    if (!row) return;
    if (!res) { row.status = 'damaged'; row.message = 'Your browser stopped reading this PDF, probably for lack of memory. Try it on its own, or on a computer.'; return; }
    const info = res.info;
    if (info.status === 'error') {
      row.status = info.refusal;
      row.message = REFUSAL_MESSAGES[info.refusal];
      return;
    }
    row.pages = info.pages;
    row.sizes = info.sizes;
    if (info.locked) { row.status = 'locked'; row.message = `${row.name}: ${REFUSAL_MESSAGES.locked}`; return; }
    if (info.signed && !row.signedOk) { row.status = 'signed'; row.message = `${row.name} is digitally signed. Changing its pages removes the signature.`; return; }
    const have = items.length;
    if (have + info.pages > deps.maxPages) {
      row.status = 'toomany';
      row.message = `This is ${fmt(info.pages)} pages. This device can lay out about ${fmt(deps.maxPages)} at once. Split it in another app first, or try on a computer.`;
      return;
    }
    row.status = 'ok';
    row.message = '';
  }

  /** Adds pages from files that have just become readable, as one step of the history. */
  function adoptReady(ready: Entry[], label: string) {
    const fresh: PageItem[] = [];
    let counted = items.length;
    for (const e of ready) {
      const row = fileById(e.id)!;
      if (row.status !== 'ok') continue;
      // Pages already in the document from an earlier file count against the limit too.
      if (counted + row.pages > deps.maxPages) {
        row.status = 'toomany';
        row.message = `This is ${fmt(row.pages)} pages. This device can lay out about ${fmt(deps.maxPages)} at once. Split it in another app first, or try on a computer.`;
        continue;
      }
      counted += row.pages;
      for (let p = 0; p < row.pages; p++) fresh.push({ key: nextKey++, file: row.id, page: p, rotate: 0, cut: false });
    }
    if (!fresh.length) return;
    const wasClean = !dirty;
    const before = items.length;
    const ids = [...cur.fileIds, ...new Set(fresh.map((f) => f.file))];
    for (const id of ids) laidOut.add(id);
    commit(label, [...items, ...fresh], ids);
    if (wasClean) baseline = signature(cur.items);
    const first = ready.filter((e) => fresh.some((f) => f.file === e.id));
    const word = first.length === 1 ? first[0].name : `${first.length} files`;
    if (before > 0) {
      const firstKey = fresh[0].key;
      hooks.say({
        text: `Added ${pagesWord(fresh.length)} from ${word} at the end.`, kind: 'info',
        actions: [{ label: 'Go to them', run: () => focusOn(firstKey) }],
      });
    }
  }

  async function addBytes(list: { name: string; bytes: Uint8Array; size?: number }[]): Promise<void> {
    if (!list.length) return;
    const my = gen;
    const added: Entry[] = [];
    // Every file still held counts, including removed ones that can be brought back with undo.
    let total = entries.reduce((n, f) => n + f.bytes.length, 0);
    for (const it of list) {
      const e: Entry = {
        id: nextId++, name: it.name, size: it.size ?? it.bytes.length, pages: 0, sizes: [], status: 'reading', message: '',
        signedOk: false, bytes: it.bytes, password: '', dismissed: false,
      };
      if (e.size > deps.maxBytes || total + e.size > deps.maxBytes) { tooBigRow(e, deps.maxBytes); e.bytes = new Uint8Array(0); }
      else total += e.size;
      entries.push(e);
      added.push(entries[entries.length - 1]);
    }
    deps.track('pdf-pages-added', { count: list.length });
    reading++;
    try {
      for (const e of added) {
        if (my !== gen) return;
        if (e.status === 'reading') await readEntry(e);
      }
    } finally { if (my === gen) reading--; }
    if (my !== gen) return;
    adoptReady(added, `add ${added.length === 1 ? added[0].name : `${added.length} files`}`);
    const bad = added.filter((e) => e.status !== 'ok' && e.status !== 'password' && e.status !== 'signed');
    const ok = added.filter((e) => e.status === 'ok').length;
    if (bad.length) {
      hooks.say({
        text: bad.length === 1
          ? `${bad[0].name} could not be added. ${ok ? 'The other files are ready.' : ''}`.trim()
          : `${bad.length} files could not be added.${ok ? ' The others are ready.' : ''}`,
        kind: 'warn',
      });
    }
  }

  // ---- Thumbnails ----
  const wanted = new Map<string, { id: number; page: number }>();
  const onScreen = new Set<string>();
  const inFlight = new Set<string>();
  let pumping = false;
  const tkey = (id: number, page: number) => `${id}:${page}`;

  function evict() {
    const keys = Object.keys(thumbs);
    let over = keys.length - THUMB_CACHE;
    for (const k of keys) {
      if (over <= 0) break;
      if (onScreen.has(k)) continue;
      const t = thumbs[k];
      if (t?.url) URL.revokeObjectURL(t.url);
      delete thumbs[k];
      over--;
    }
  }

  async function pump() {
    if (pumping) return;
    pumping = true;
    const my = gen;
    try {
      while (wanted.size && my === gen) {
        const lastWanted = [...wanted.values()].pop()!;
        const row = fileById(lastWanted.id);
        const batch = [...wanted.entries()].filter(([, v]) => v.id === lastWanted.id).slice(-THUMB_BATCH);
        for (const [k] of batch) { wanted.delete(k); inFlight.add(k); }
        if (!row || row.status !== 'ok') { for (const [k] of batch) inFlight.delete(k); continue; }
        const pagesList = batch.map(([, v]) => v.page).sort((a, b) => a - b);
        const res = await ask<'thumbs'>({ kind: 'thumbs', bytes: row.bytes, password: entries.find((e) => e.id === row.id)?.password || undefined, pages: pagesList, max: THUMB_MAX }, (m) => {
          if (m.kind !== 'thumb' || my !== gen) return;
          const t = m.thumb;
          const k = tkey(row.id, t.page);
          thumbs[k] = { url: t.png ? URL.createObjectURL(new Blob([t.png as BlobPart], { type: 'image/png' })) : null, w: t.width, h: t.height };
          inFlight.delete(k);
        });
        for (const [k] of batch) {
          if (inFlight.delete(k) || !res) thumbs[k] ??= { url: null, w: 0, h: 0 };
        }
        evict();
      }
    } finally { pumping = false; }
  }

  // ---- Public ----
  const api = {
    /** The screen's notice slot and live region. */
    bind(h: { say: PagesDeps['say']; announce: PagesDeps['announce'] }) { hooks = h; },

    // State
    get files(): PagesFile[] { return shownFiles; },
    get items(): Items { return items; },
    get selected(): ReadonlySet<number> { return selected; },
    get saveAs() { return saveAs; },
    get scope() { return scope; },
    get zoom() { return zoom; },
    get reading() { return reading; },
    get building() { return building; },
    get progress() { return progress; },
    get dirty() { return dirty; },
    get focusReq() { return focusReq; },
    get last() { return last; },
    get parts() { return parts; },
    get scopedCount() { return scoped.length; },
    get name() { return outName; },
    get nameText() { return nameText ?? defaultName(sourceNames); },
    get askAgain() { return askAgain; },
    get fileCount() { return goodFiles.length; },
    get canUndo() { return at > 0; },
    get canRedo() { return at < states.length - 1; },
    get undoLabel() { return at > 0 ? states[at].label : ''; },
    get redoLabel() { return at < states.length - 1 ? states[at + 1].label : ''; },
    fileOf: (id: number) => fileById(id),
    sizeOf: (id: number, page: number) => fileById(id)?.sizes[page],
    thumb: (id: number, page: number) => thumbs[tkey(id, page)],
    /** The first file that needs a password, for the unlock form. */
    get locked(): PagesFile | undefined { return shownFiles.find((f) => f.status === 'password' || f.status === 'wrong-password'); },
    get signed(): PagesFile | undefined { return shownFiles.find((f) => f.status === 'signed'); },

    /** What Download will make, in words. */
    get summary(): string {
      const n = scoped.length;
      if (saveAs === 'images') return `Images, ${pagesWord(n)}`;
      if (saveAs === 'several' && parts.length > 1) return `${parts.length} PDFs, ${pagesWord(n)}, ${outName}-part-1.pdf and on`;
      return `One PDF, ${pagesWord(n)}, ${outName}.pdf`;
    },

    async addFiles(files: File[]) {
      const pdfs = files.filter(isPdf);
      const list: { name: string; bytes: Uint8Array; size: number }[] = [];
      for (const f of pdfs) {
        // A file too big for the device is never read into memory: its row says so at once.
        if (f.size > deps.maxBytes) list.push({ name: f.name, bytes: new Uint8Array(0), size: f.size });
        else list.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()), size: f.size });
      }
      await addBytes(list);
    },
    addBytes,

    async unlock(id: number, password: string) {
      const e = fileById(id);
      if (!e || !password) return;
      e.password = password;
      e.status = 'reading';
      reading++;
      try { await readEntry(e); } finally { reading--; }
      if ((e.status as FileStatus) === 'ok') adoptReady([e], `add ${e.name}`);
    },
    /** A signed file, used anyway: its pages join, and the signature is removed on saving. */
    async useSigned(id: number) {
      const e = fileById(id);
      if (!e || e.status !== 'signed') return;
      e.signedOk = true;
      e.status = 'reading';
      reading++;
      try { await readEntry(e); } finally { reading--; }
      if ((e.status as FileStatus) === 'ok') adoptReady([e], `add ${e.name}`);
    },
    /** Leaves a file that could not be used out of the list. */
    leaveOut(id: number) {
      const e = fileById(id);
      if (e && e.status !== 'ok') { e.dismissed = true; release(); }
    },
    removeFile(id: number) {
      const e = fileById(id);
      if (!e) return;
      if (e.status !== 'ok') { e.dismissed = true; release(); return; }
      if (!editable()) return;
      const next = items.filter((it) => it.file !== id);
      commit(`remove ${e.name}`, next, cur.fileIds.filter((f) => f !== id));
      hooks.announce(`${e.name} removed. Undo is available.`);
    },

    // Selection
    toggle(key: number, how: 'one' | 'add' | 'range' = 'one') {
      if (how === 'range' && anchor !== null) {
        const a = items.findIndex((it) => it.key === anchor), b = items.findIndex((it) => it.key === key);
        if (a >= 0 && b >= 0) {
          const [lo, hi] = a < b ? [a, b] : [b, a];
          selected = new Set([...(how === 'range' ? selected : []), ...items.slice(lo, hi + 1).map((it) => it.key)]);
          return;
        }
      }
      const next = new Set(selected);
      if (next.has(key)) next.delete(key); else next.add(key);
      selected = next;
      anchor = key;
    },
    /** Shift + Arrow: the selection grows to cover the pages between the anchor and `key`. */
    extendTo(key: number) {
      const from = anchor ?? key;
      anchor = from;
      const a = items.findIndex((it) => it.key === from), b = items.findIndex((it) => it.key === key);
      if (a < 0 || b < 0) return;
      const [lo, hi] = a < b ? [a, b] : [b, a];
      selected = new Set(items.slice(lo, hi + 1).map((it) => it.key));
    },
    selectAll() { selected = new Set(items.map((it) => it.key)); },
    clearSelection() { selected = new Set(); anchor = null; },
    /** "3-7, 10": selects exactly those pages. */
    selectRange(text: string): { ok: true; count: number } | { ok: false; error: string } {
      const r = parsePageRange(text, items.length);
      if ('error' in r) return { ok: false, error: r.error.startsWith('This document has') ? `Type pages like 3-7, 10. ${r.error}` : r.error };
      selected = keysForRange(items, r.pages);
      anchor = null;
      return { ok: true, count: selected.size };
    },

    // Editing
    rotate(by: 90 | -90) {
      if (!editable() || !selected.size) return;
      const n = selected.size;
      commit(`rotate ${pagesWord(n)}`, rotateSelected(items, selected, by));
      hooks.announce(`${pagesWord(n)} turned ${by > 0 ? 'right' : 'left'}.`);
    },
    deleteSelected() {
      if (!editable() || !selected.size) return;
      const n = selected.size;
      const firstAt = items.findIndex((it) => selected.has(it.key));
      const next = deleteSelected(items, selected);
      commit(`delete ${pagesWord(n)}`, next);
      selected = new Set();
      anchor = null;
      focusOn(next.length ? next[Math.min(firstAt, next.length - 1)].key : null);
      hooks.say({ text: `${pagesWord(n)} deleted.`, kind: 'info', actions: [{ label: 'Undo', run: () => api.undo() }], ms: 8000 });
      hooks.announce(`${pagesWord(n)} deleted. ${pagesWord(next.length)} left.`);
    },
    /** Earlier or later by `by` places (a row is several places). */
    move(by: number) {
      if (!editable() || !selected.size || !by) return;
      const next = moveSelected(items, selected, by);
      if (next.every((it, i) => it.key === items[i].key)) return;
      commit(`move ${pagesWord(selected.size)}`, next);
      hooks.announce(moveMessage(next, selected));
    },
    moveTo(where: 'start' | 'end' | number) {
      if (!editable() || !selected.size) return;
      const next = where === 'start' || where === 'end' ? moveToEdge(items, selected, where) : moveToPosition(items, selected, where);
      if (next.every((it, i) => it.key === items[i].key)) return;
      commit(`move ${pagesWord(selected.size)}`, next);
      const say = where === 'start' ? `${pagesWord(selected.size)} moved to start.` : where === 'end' ? `${pagesWord(selected.size)} moved to end.` : '';
      hooks.announce(say ? `${say} ${moveMessage(next, selected)}` : moveMessage(next, selected));
    },
    /** A drop: `keys` go before the page `beforeKey`, or to the end. */
    drop(keys: ReadonlySet<number>, beforeKey: number | null) {
      if (!editable() || !keys.size) return;
      const next = moveBefore(items, keys, beforeKey);
      if (next.every((it, i) => it.key === items[i].key)) return;
      commit(`move ${pagesWord(keys.size)}`, next);
      hooks.announce(moveMessage(next, keys));
    },
    /** Split before this page (or take the cut away). */
    toggleCut(key: number) {
      if (!editable()) return;
      const idx = items.findIndex((it) => it.key === key);
      if (idx < 1) return;
      const on = !items[idx].cut;
      commit(on ? 'cut' : 'remove cut', setCut(items, key, on));
      if (on && saveAs !== 'several') saveAs = 'several';
    },
    cuts(how: { every: number } | { perFile: true } | { after: number[] } | { none: true }) {
      if (!editable()) return;
      const next = 'every' in how ? cutsEvery(items, how.every) : 'perFile' in how ? cutsPerFile(items) : 'after' in how ? cutsAfter(items, how.after) : clearCuts(items);
      if (next.every((it, i) => it.cut === items[i].cut)) return;
      commit('set the parts', next);
    },

    undo() {
      if (at === 0 || building) return;
      const label = states[at].label;
      const before = new Set(items.map((it) => it.key));
      at--;
      const back = items.filter((it) => !before.has(it.key));
      hooks.say(null);
      hooks.announce(`Undid ${label}.`);
      if (back.length) { selected = new Set(back.map((it) => it.key)); focusOn(back[0].key); }
      else if (selected.size) { const live = new Set(items.map((it) => it.key)); selected = new Set([...selected].filter((k) => live.has(k))); }
    },
    redo() {
      if (at >= states.length - 1 || building) return;
      at++;
      hooks.announce(`Redid ${states[at].label}.`);
    },
    /** Every page back as the files were added, asked once. */
    startAgain(confirmed = false) {
      if (!confirmed) {
        askAgain = true;
        hooks.say({
          text: 'Put everything back as it was?', kind: 'warn',
          actions: [{ label: 'Start again', run: () => api.startAgain(true) }, { label: 'Keep editing', run: () => { askAgain = false; hooks.say(null); } }],
        });
        return;
      }
      askAgain = false;
      hooks.say(null);
      if (!editable()) return;
      const fresh: PageItem[] = [];
      for (const id of cur.fileIds) {
        const f = fileById(id);
        if (f) for (let p = 0; p < f.pages; p++) fresh.push({ key: nextKey++, file: id, page: p, rotate: 0, cut: false });
      }
      commit('start again', fresh);
      selected = new Set();
    },

    // Settings of the save
    setSaveAs(v: SaveAs) { saveAs = v; },
    setScope(v: Scope) { scope = v; },
    setName(t: string) { nameText = t; },
    setZoom(z: Zoom) {
      zoom = z;
      if (deps.persist) try { localStorage.setItem(SIZE_KEY, z); } catch { /* private mode */ }
    },

    // Thumbnails
    want(id: number, page: number) {
      const k = tkey(id, page);
      onScreen.add(k);
      if (thumbs[k] || inFlight.has(k) || wanted.has(k)) return;
      wanted.set(k, { id, page });
      void pump();
    },
    unwant(id: number, page: number) {
      const k = tkey(id, page);
      onScreen.delete(k);
      wanted.delete(k);
    },

    /** A page drawn large, for the preview. */
    async preview(id: number, page: number): Promise<{ url: string; w: number; h: number } | null> {
      const row = fileById(id);
      if (!row || row.status !== 'ok') return null;
      let out: { url: string; w: number; h: number } | null = null;
      await ask<'thumbs'>({ kind: 'thumbs', bytes: row.bytes, password: row.password || undefined, pages: [page], max: 1100 }, (m) => {
        if (m.kind === 'thumb' && m.thumb.png) out = { url: URL.createObjectURL(new Blob([m.thumb.png as BlobPart], { type: 'image/png' })), w: m.thumb.width, h: m.thumb.height };
      });
      return out;
    },

    /** Makes the files Download gives. Edits wait while it runs. */
    async build(image: ImageSettings): Promise<BuildOutcome> {
      if (building) return { ok: false, message: 'Making your file. Try again in a moment.' };
      const list = scoped;
      if (!list.length) return { ok: false, message: 'There are no pages to save.' };
      const my = gen;
      building = true;
      progress = null;
      try {
        const used = [...new Set(list.map((it) => it.file))];
        const rows = used.map((id) => fileById(id)!);
        const index = new Map(used.map((id, i) => [id, i]));
        const sources: SourceFile[] = rows.map((r) => ({ name: r.name, bytes: r.bytes, password: r.password || undefined }));
        const options = { allowSigned: rows.some((r) => r.signedOk) || undefined, maxTotalBytes: deps.maxBytes };
        const ref = (it: PageItem): PageRef => ({ source: index.get(it.file)!, page: it.page, rotate: it.rotate });
        const total = list.length;
        const failed = (r: Extract<BuildResult, { status: 'error' }>): BuildOutcome => ({
          ok: false,
          message: r.source !== undefined && rows[r.source] ? `${rows[r.source].name}: ${r.message}` : r.message,
        });

        if (saveAs === 'images') {
          const out: { pos: number; file: OutFile }[] = [];
          let done = 0, failedPages = 0;
          progress = { done: 0, of: total };
          const ext = { jpeg: 'jpg', png: 'png', webp: 'webp' }[image.format];
          const mime = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[image.format];
          for (const row of rows) {
            const mine = list.map((it, pos) => ({ it, pos })).filter((x) => x.it.file === row.id);
            const byPage = new Map(mine.map((x) => [x.it.page, x.pos]));
            const res = await ask<'images'>({
              kind: 'images', name: row.name, bytes: row.bytes,
              options: {
                format: image.format, quality: image.quality, password: row.password || undefined,
                ...(image.longestSide ? { longestSide: image.longestSide } : { ppi: 200 }),
                pages: mine.map((x) => ({ page: x.it.page, rotate: x.it.rotate })),
              },
            }, (m) => {
              if (m.kind !== 'image') return;
              const pos = byPage.get(m.image.page);
              if (pos === undefined) return;
              out.push({ pos, file: { status: 'ok', outName: imageName(outName, pos + 1, total, ext), outBytes: m.image.bytes, outType: mime } });
              progress = { done: ++done, of: total };
            });
            if (my !== gen) return { ok: false, message: 'Stopped.' };
            if (!res) return { ok: false, message: 'Your browser stopped working on this file, probably for lack of memory. Try fewer pages, or a computer.' };
            if (res.result.status === 'error') return { ok: false, message: `${row.name}: ${REFUSAL_MESSAGES[res.result.refusal]}` };
            failedPages += res.result.failed.length;
          }
          out.sort((a, b) => a.pos - b.pos);
          if (!out.length) return { ok: false, message: 'No page could be drawn.' };
          const files = out.map((o) => o.file);
          last = { kept: [], lost: failedPages ? [`${pagesWord(failedPages)} could not be drawn and ${failedPages === 1 ? 'is' : 'are'} not in the ZIP.`] : [], name: `${outName}-pages.zip` };
          return { ok: true, files, pages: files.length, bytes: files.reduce((n, f) => n + f.outBytes.length, 0), kept: [], lost: last.lost, failedPages, zipName: `${outName}-pages.zip` };
        }

        const several = saveAs === 'several' && parts.length > 1;
        if (!several) {
          const res = await ask<'build'>({ kind: 'build', sources, refs: list.map(ref), options });
          if (my !== gen) return { ok: false, message: 'Stopped.' };
          if (!res) return { ok: false, message: 'Your browser stopped working on this file, probably for lack of memory. Try fewer pages, or a computer.' };
          if (res.result.status === 'error') return failed(res.result);
          const r = res.result;
          const file: OutFile = { status: 'ok', outName: `${outName}.pdf`, outBytes: r.bytes, outType: 'application/pdf' };
          last = { kept: r.kept, lost: r.lost, name: file.outName };
          return { ok: true, files: [file], pages: r.pages, bytes: r.bytes.length, kept: r.kept, lost: r.lost, failedPages: 0, zipName: `${outName}.zip` };
        }

        const files: OutFile[] = [];
        let bad: BuildOutcome | null = null;
        const kept = new Set<string>(), lost = new Set<string>();
        const res = await ask<'build-many'>({
          kind: 'build-many', sources, options,
          outputs: parts.map((p, i) => ({ name: partName(outName, i + 1), refs: p.items.map(ref) })),
        }, (m) => {
          if (m.kind !== 'built') return;
          if (m.result.status === 'error') { bad ??= failed(m.result); return; }
          files[m.index] = { status: 'ok', outName: m.name, outBytes: m.result.bytes, outType: 'application/pdf' };
          m.result.kept.forEach((k) => kept.add(k));
          m.result.lost.forEach((k) => lost.add(k));
          progress = { done: files.filter(Boolean).length, of: parts.length };
        });
        if (my !== gen) return { ok: false, message: 'Stopped.' };
        if (!res) return { ok: false, message: 'Your browser stopped working on this file, probably for lack of memory. Try fewer pages, or a computer.' };
        if (bad) return bad;
        const made = files.filter(Boolean);
        last = { kept: [...kept], lost: [...lost], name: `${outName}.zip` };
        return { ok: true, files: made, pages: total, bytes: made.reduce((n, f) => n + f.outBytes.length, 0), kept: [...kept], lost: [...lost], failedPages: 0, zipName: `${outName}.zip` };
      } finally {
        if (my === gen) { building = false; progress = null; }
      }
    },

    /** The saved document is the new "clean": leaving now loses nothing. */
    /** After a download. Only a PDF of every page saves the edits; some pages, or pictures, do not. */
    markSaved() {
      if (saveAs === 'images' || scoped.length !== items.length) return;
      baseline = signature(items);
    },

    /** Forget everything (Clear the queue). */
    reset() {
      gen++;
      stopWorker();
      for (const t of Object.values(thumbs)) if (t.url) URL.revokeObjectURL(t.url);
      thumbs = {};
      wanted.clear(); inFlight.clear(); onScreen.clear();
      pumping = false;
      entries = [];
      states = [{ label: '', items: [], fileIds: [] }];
      at = 0;
      selected = new Set();
      anchor = null;
      baseline = '';
      laidOut.clear();
      reading = 0;
      building = false;
      progress = null;
      last = null;
      nameText = null;
      scope = 'all';
      askAgain = false;
    },
    destroy() { api.reset(); },
  };
  return api;
}

export type PagesSession = ReturnType<typeof createPagesSession>;
export { baseName };
