// The PDF tool's state: its own queue, purpose and results, beside the image session. Adding PDFs
// compresses them straight away, one at a time, in one worker; changing the purpose runs them all
// again. A password is kept in memory for its file only, never saved, so a change of purpose can
// re-run that file. Results have the image tool's shape, so Download, ZIP and Save to folder work
// unchanged.
import { pdfGoalById, type PdfGoalId } from '../pdf/goals';
import type { PdfResult } from '../pdf/compress';
import type { PdfWorkerRequest, PdfWorkerResponse } from '../lib/pdf.worker';
import type { RowResult } from './session.svelte';

export interface PdfWorkerLike {
  postMessage(m: PdfWorkerRequest): void;
  addEventListener(type: 'message' | 'error', l: (e: any) => void): void;
  removeEventListener(type: 'message' | 'error', l: (e: any) => void): void;
  terminate(): void;
}

export interface PdfSessionDeps {
  createWorker: () => PdfWorkerLike;
  persist: boolean;
  /** The biggest PDF this device should take on. */
  maxBytes: number;
  track: (event: string, data?: Record<string, unknown>) => void;
}

export type PdfRow = RowResult & Partial<Pick<PdfResult, 'refusal' | 'pages' | 'pictures'>>;

type Item = { name: string; bytes: Uint8Array; size: number };

export interface PdfSession {
  readonly goal: PdfGoalId; readonly queue: Item[]; readonly results: (PdfRow | undefined)[];
  readonly processing: boolean;
  addFiles(files: File[]): Promise<void>;
  setGoal(id: PdfGoalId): void;
  /** Try one file again with its password. */
  unlock(i: number, password: string): Promise<void>;
  /** Page 1 of the original or the result, as an object URL; null when it cannot be drawn. */
  preview(i: number, which: 'before' | 'after'): Promise<string | null>;
  cancel(): void; reset(): void; destroy(): void;
}

const GOAL_KEY = 'scalir:pdf-goal:v1';
const PREVIEW_MAX = 1100;
const MB = 1024 * 1024;

export const isPdf = (f: { name: string; type?: string }) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

/** 150 MB on phones and tablets, 400 MB elsewhere: the engine needs several times a file's size. */
export function defaultMaxBytes(): number {
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return (coarse ? 150 : 400) * MB;
}

function loadGoal(persist: boolean): PdfGoalId {
  if (!persist) return 'email';
  try {
    const g = localStorage.getItem(GOAL_KEY);
    return g && pdfGoalById(g) ? (g as PdfGoalId) : 'email';
  } catch {
    return 'email';
  }
}

function tooBig(item: Item, max: number): PdfRow {
  return {
    name: item.name, outName: item.name, status: 'error', action: '', resized: false, compressed: false,
    converted: false, origDims: [0, 0], newDims: [0, 0], origBytes: item.size, newBytes: 0, outType: 'application/pdf',
    message: `This PDF is ${Math.round(item.size / MB)} MB, more than this device can safely work on (${Math.round(max / MB)} MB).`
      + (max < 400 * MB ? ' Try it on a computer.' : ''),
  };
}

export function createPdfSession(deps: PdfSessionDeps): PdfSession {
  let goal = $state<PdfGoalId>(loadGoal(deps.persist));
  let queue = $state<Item[]>([]);
  let results = $state<(PdfRow | undefined)[]>([]);
  let processing = $state(false);

  const passwords = new Map<number, string>();
  const previews = new Map<string, Promise<string | null>>();
  let worker: PdfWorkerLike | null = null;
  let nextId = 0;
  let gen = 0;
  let rev = 0;

  function ensureWorker(): PdfWorkerLike {
    worker ??= deps.createWorker();
    return worker;
  }

  /** One request to the worker; null when the worker was stopped or failed. */
  function ask<K extends PdfWorkerRequest['kind']>(
    req: Omit<Extract<PdfWorkerRequest, { kind: K }>, 'id'>,
  ): Promise<Extract<PdfWorkerResponse, { kind: K }> | null> {
    const w = ensureWorker();
    const id = ++nextId;
    return new Promise((resolve) => {
      const onMessage = (e: { data: PdfWorkerResponse }) => {
        if (e.data.id !== id) return;
        done(e.data as Extract<PdfWorkerResponse, { kind: K }>);
      };
      const onError = () => done(null);
      const done = (v: Extract<PdfWorkerResponse, { kind: K }> | null) => {
        w.removeEventListener('message', onMessage);
        w.removeEventListener('error', onError);
        pending.delete(stop);
        resolve(v);
      };
      const stop = () => done(null);
      pending.add(stop);
      w.addEventListener('message', onMessage);
      w.addEventListener('error', onError);
      w.postMessage({ ...req, id } as unknown as PdfWorkerRequest);
    });
  }
  const pending = new Set<() => void>();

  function stopWorker() {
    for (const stop of [...pending]) stop();
    worker?.terminate();
    worker = null;
  }

  function clearPreviews() {
    for (const p of previews.values()) p.then((u) => u && URL.revokeObjectURL(u)).catch(() => {});
    previews.clear();
  }

  async function processPending(): Promise<void> {
    if (processing) return;
    const my = gen;
    processing = true;
    let finished = 0;
    try {
      // Always the first file without a result, so a file unlocked mid-run is picked up too.
      for (let i = results.findIndex((r) => !r); i >= 0; i = results.findIndex((r) => !r)) {
        if (my !== gen) return;
        const item = queue[i];
        if (item.size > deps.maxBytes) { results[i] = tooBig(item, deps.maxBytes); continue; }
        const res = await ask<'compress'>({ kind: 'compress', name: item.name, bytes: item.bytes, goal, password: passwords.get(i) });
        if (my !== gen) return;
        if (!res) {
          results[i] = { ...tooBig(item, deps.maxBytes), message: 'Your browser stopped working on this PDF, probably for lack of memory. Try it on its own, or on a computer.' };
          continue;
        }
        const r = res.result;
        results[i] = { ...r, kept: r.action === 'kept', rev: ++rev };
        if (r.status === 'ok') finished++;
      }
    } finally {
      if (my === gen) processing = false;
    }
    if (finished && my === gen) deps.track('pdf-compressed', { goal, count: finished });
  }

  /** Stop what is running and forget the results, keeping the queue (a new purpose). */
  function restart() {
    gen++;
    processing = false;
    stopWorker();
    results = queue.map(() => undefined);
    clearPreviews();
    void processPending();
  }

  return {
    get goal() { return goal; },
    get queue() { return queue; },
    get results() { return results; },
    get processing() { return processing; },

    async addFiles(files) {
      const pdfs = files.filter(isPdf);
      if (!pdfs.length) return;
      // A file too big for the device is never read into memory: its row says so at once.
      const items: Item[] = [];
      const rows: (PdfRow | undefined)[] = [];
      for (const f of pdfs) {
        if (f.size > deps.maxBytes) {
          const item = { name: f.name, bytes: new Uint8Array(0), size: f.size };
          items.push(item);
          rows.push(tooBig(item, deps.maxBytes));
          continue;
        }
        const bytes = new Uint8Array(await f.arrayBuffer());
        items.push({ name: f.name, bytes, size: bytes.length });
        rows.push(undefined);
      }
      queue = [...queue, ...items];
      results = [...results, ...rows];
      deps.track('pdf-added', { count: items.length });
      await processPending();
    },

    setGoal(id) {
      if (!pdfGoalById(id) || id === goal) return;
      goal = id;
      if (deps.persist) try { localStorage.setItem(GOAL_KEY, id); } catch { /* private mode */ }
      if (queue.length) restart();
    },

    async unlock(i, password) {
      if (!queue[i] || !password) return;
      passwords.set(i, password);
      results[i] = undefined;
      for (const [k, p] of [...previews]) {
        if (!k.startsWith(`${i}:`)) continue;
        previews.delete(k);
        p.then((u) => u && URL.revokeObjectURL(u)).catch(() => {});
      }
      await processPending();
    },

    preview(i, which) {
      const item = queue[i], r = results[i];
      const bytes = which === 'before' ? item?.bytes : r?.outBytes;
      if (!bytes) return Promise.resolve(null);
      const key = `${i}:${which}:${which === 'after' ? r?.rev : 0}`;
      let p = previews.get(key);
      if (!p) {
        p = ask<'preview'>({ kind: 'preview', bytes, password: passwords.get(i), max: PREVIEW_MAX })
          .then((res) => (res?.png ? URL.createObjectURL(new Blob([res.png as BlobPart], { type: 'image/png' })) : null));
        previews.set(key, p);
      }
      return p;
    },

    cancel() {
      gen++;
      processing = false;
      stopWorker();
      // Previews being drawn were stopped too: forget them, so they are drawn again when asked.
      clearPreviews();
    },

    reset() {
      gen++;
      processing = false;
      stopWorker();
      clearPreviews();
      passwords.clear();
      queue = [];
      results = [];
    },

    destroy() {
      this.reset();
    },
  };
}
