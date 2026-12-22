// The Protect and clean job's state: add or remove a password, see and remove hidden details, and
// redact. It talks to the PDF worker through the same messages as the compressor and keeps its own
// state, so the screens in src/tool/protect/ need nothing from the other jobs.
//
// Every file of the host's queue gets a FileState. A password the person types is kept in memory
// only, for its file, and never saved. The password they choose to add lives in `form` and is
// cleared after a download. One worker job runs at a time (a big PDF needs several times its own
// size in memory); page pictures wait behind anything the person asked for.
import type { PdfWorkerLike } from './pdfSession.svelte';
import type { PdfWorkerRequest, PdfWorkerResponse } from '../pdf/dispatch';
import type { PdfInfo, PageSize } from '../pdf/render';
import type { DetailGroup, DetailItem, DetailScan } from '../pdf/details';
import type { WordMatch } from '../pdf/redact';
import type { VerifyResult, AreaCheck } from '../pdf/verify';
import {
  areasOf, markFromFound, markOf, passed, suffixed, wordsOf, splitWords, type UiMark,
} from './protect/model';
import type { Rect } from '../pdf/redact';

export interface ProtectFile { name: string; bytes: Uint8Array }

export interface ProtectDeps {
  createWorker: () => PdfWorkerLike;
  track?: (event: string, data?: Record<string, unknown>) => void;
}

export type Opening = 'checking' | 'ready' | 'password' | 'wrong-password' | 'damaged';

/** One piece of work on one file: what it made, or why it did not. */
export interface Job {
  status: 'idle' | 'working' | 'done' | 'refused' | 'error';
  refusal?: string;
  message?: string;
  name?: string;
  bytes?: Uint8Array;
}
const idle = (): Job => ({ status: 'idle' });

export const DETAIL_TITLES: Record<DetailGroup, string> = {
  author: 'Who made it', history: 'Edit history', attachments: 'Attachments', scripts: 'Scripts and actions',
  comments: 'Comments and notes', forms: 'Form data', layers: 'Hidden layers', thumbnails: 'Page thumbnails',
  'app-data': 'Data of other programs', title: 'Title',
};
/** Groups that are ticked when they are found. Comments, form data and the title are content, so they are not. */
const TICKED_BY_DEFAULT: DetailGroup[] = ['author', 'history', 'attachments', 'scripts', 'layers', 'thumbnails', 'app-data'];

export interface DetailsState {
  status: 'idle' | 'scanning' | 'found' | 'nothing' | 'working' | 'done' | 'refused' | 'error';
  refusal?: string;
  message?: string;
  scan?: DetailScan;
  /** Which groups are ticked (will be removed). */
  groups: Partial<Record<DetailGroup, boolean>>;
  /** Attachments (and other items) the person unticked inside a ticked group. */
  kept: string[];
  result?: {
    name: string; bytes: Uint8Array; removed: DetailItem[]; stillThere: DetailItem[]; scan: DetailScan;
    before: number; after: number; /** The values, kept for "Show what was removed". */ was: DetailItem[];
  };
}
const blankDetails = (): DetailsState => ({ status: 'idle', groups: {}, kept: [] });

export interface FileState {
  id: number;
  name: string;
  bytes: Uint8Array;
  opening: Opening;
  info?: Extract<PdfInfo, { status: 'ok' }>;
  add: Job;
  remove: Job;
  details: DetailsState;
}

export type RedactPhase = 'opening' | 'marking' | 'confirm' | 'applying' | 'passed' | 'failed' | 'error' | 'checkError' | 'signed' | 'cannot' | 'refused';
export type StepState = 'waiting' | 'working' | 'done';

export interface RedactResult {
  bytes: Uint8Array;
  name: string;
  verify: VerifyResult;
  areas: AreaCheck[] | null;
  sha256: string;
  method: 'marks' | 'pictures';
  checkedAt: Date;
}

export interface FindState {
  text: string;
  matchCase: boolean;
  wholeWords: boolean;
  status: 'idle' | 'working' | 'done' | 'error';
  message?: string;
  /** How many matches the search found that were not marks already. */
  found: number;
  /** The words that were searched for, as the search used them. */
  searched: string[];
  pagesWithoutText: number[];
}

export interface RedactState {
  file: number;
  phase: RedactPhase;
  refusal?: string;
  message?: string;
  sizes: PageSize[];
  page: number;
  tool: 'area' | 'find' | null;
  zoom: 'fit' | '100' | '150';
  preview: boolean;
  marks: UiMark[];
  proposed: WordMatch[];
  ticked: string[];
  find: FindState;
  steps: StepState[];
  result?: RedactResult;
  /** Set while "Go ahead" on a signed file waits for its tick. */
  breakSignature: boolean;
}

export interface PasswordForm { password: string; again: string; show: boolean; submitted: boolean; breakSignature: boolean }

export interface ProtectSession {
  readonly files: FileState[];
  readonly form: PasswordForm;
  readonly redact: RedactState | null;
  readonly formError: string | null;
  /** Whether a password for this file was already given (to the compressor, or typed here). */
  knows(i: number): boolean;
  passwordFor(i: number): string | undefined;
  sync(files: ProtectFile[], known?: (i: number) => string | undefined): void;
  // Passwords
  lockAll(): Promise<void>;
  /** Tries the password for a file that needs one, and saves a copy without it. */
  unlock(i: number, password: string): Promise<void>;
  forgetPassword(): void;
  // Hidden details
  scan(i: number): Promise<void>;
  scanAll(): Promise<void>;
  tickGroup(i: number, group: DetailGroup, on: boolean): void;
  tickItem(i: number, id: string, on: boolean): void;
  selectedCount(i: number): number;
  strip(i: number): Promise<void>;
  stripAll(from: number): Promise<void>;
  // Redact
  openRedact(i: number): Promise<void>;
  closeRedact(): void;
  unlockRedact(password: string): Promise<void>;
  setPage(n: number): void;
  setTool(t: RedactState['tool']): void;
  setZoom(z: RedactState['zoom']): void;
  setPreview(on: boolean): void;
  find(): Promise<void>;
  tickProposed(id: string, on: boolean): void;
  markProposed(onlyTicked: boolean): void;
  addArea(page: number, rect: Rect): string;
  setMarkRects(id: string, rects: Rect[]): void;
  commitMark(): void;
  removeMark(id: string): void;
  removeAllMarks(): void;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  undo(): void;
  redo(): void;
  review(): void;
  backToMarks(): void;
  apply(removeSignatures?: boolean): Promise<void>;
  retryCheck(): Promise<void>;
  fixAndCheck(): Promise<void>;
  toPictures(): Promise<void>;
  // Pictures of pages
  page(fileIndex: number, page: number, max: number, prio?: 'now' | 'later'): Promise<string | null>;
  pictureOf(bytes: Uint8Array, password: string | undefined, page: number, max: number): Promise<string | null>;
  /** What the current pill would download, in queue order. */
  outputs(pill: 'add' | 'remove' | 'details'): { name: string; bytes: Uint8Array }[];
  destroy(): void;
}

/** The worker's answer to a request of kind K (the two password answers share one message type). */
type ReplyOf<K extends PdfWorkerRequest['kind']> = PdfWorkerResponse extends infer R
  ? R extends { kind: infer RK } ? (K extends RK ? R : never) : never
  : never;

const NOW = 0, LATER = 1;
const PASSWORD_MISMATCH = 'The two passwords are different. Type them again.';
const PASSWORD_EMPTY = 'Type a password to continue.';
const MAX_HISTORY = 100;

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource));
  return Array.from(h, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createProtectSession(deps: ProtectDeps): ProtectSession {
  let files = $state<FileState[]>([]);
  let form = $state<PasswordForm>({ password: '', again: '', show: false, submitted: false, breakSignature: false });
  let redact = $state<RedactState | null>(null);
  let undoStack = $state<UiMark[][]>([]);
  let redoStack = $state<UiMark[][]>([]);

  const passwords = new Map<number, string>();
  const pictures = new Map<string, Promise<string | null>>();
  let nextFile = 0;
  let nextReq = 0;
  let nextMark = 0;
  let worker: PdfWorkerLike | null = null;
  let dead = false;

  // ---- The worker, one job at a time ----
  const waiting: { prio: number; run: () => Promise<void> }[] = [];
  let busy = false;
  const stops = new Set<() => void>();

  function enqueue<T>(prio: number, fn: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      waiting.push({ prio, run: async () => { try { resolve(await fn()); } catch (e) { reject(e); } } });
      void pump();
    });
  }
  async function pump() {
    if (busy) return;
    busy = true;
    try {
      while (waiting.length && !dead) {
        waiting.sort((a, b) => a.prio - b.prio);
        await waiting.shift()!.run();
      }
    } finally { busy = false; }
  }

  function post<K extends PdfWorkerRequest['kind']>(
    req: Omit<Extract<PdfWorkerRequest, { kind: K }>, 'id'>, collect?: (m: PdfWorkerResponse) => void,
  ): Promise<ReplyOf<K> | null> {
    worker ??= deps.createWorker();
    const w = worker;
    const id = ++nextReq;
    return new Promise((resolve) => {
      const finish = (v: ReplyOf<K> | null) => {
        w.removeEventListener('message', onMessage);
        w.removeEventListener('error', onError);
        stops.delete(stop);
        resolve(v);
      };
      const onMessage = (e: { data: PdfWorkerResponse }) => {
        if (e.data.id !== id) return;
        if (e.data.kind === 'failed') return finish(null);
        if (e.data.kind === req.kind) return finish(e.data as ReplyOf<K>);
        collect?.(e.data);
      };
      const onError = () => finish(null);
      const stop = () => finish(null);
      stops.add(stop);
      w.addEventListener('message', onMessage);
      w.addEventListener('error', onError);
      // Marks and choices are reactive proxies, which cannot be sent to a worker: plain copies go. The file's bytes go as they are.
      const msg = Object.fromEntries(Object.entries({ ...req, id }).map(([k, v]) => [k, v instanceof Uint8Array ? v : $state.snapshot(v)]));
      w.postMessage(msg as unknown as PdfWorkerRequest);
    });
  }
  const ask = <K extends PdfWorkerRequest['kind']>(req: Omit<Extract<PdfWorkerRequest, { kind: K }>, 'id'>, prio = NOW) =>
    enqueue(prio, () => post<K>(req));

  const byId = (id: number) => files.find((f) => f.id === id);
  const pw = (f: FileState) => passwords.get(f.id);

  // ---- The queue ----
  function sync(next: ProtectFile[], known?: (i: number) => string | undefined) {
    const old = new Map(files.map((f) => [f.bytes, f]));
    const list: FileState[] = next.map((n, i) => {
      const had = old.get(n.bytes);
      if (had) { had.name = n.name; return had; }
      const f: FileState = { id: ++nextFile, name: n.name, bytes: n.bytes, opening: 'checking', add: idle(), remove: idle(), details: blankDetails() };
      const k = known?.(i);
      if (k) passwords.set(f.id, k);
      return f;
    });
    for (const f of files) if (!list.includes(f)) { passwords.delete(f.id); dropPictures(f.id); }
    files = list;
    for (const f of list) if (f.opening === 'checking' && !f.info) void open(f);
    if (redact && !files[redact.file]) redact = null;
  }

  async function open(f: FileState) {
    const res = await ask<'info'>({ kind: 'info', bytes: f.bytes, password: pw(f) }, LATER);
    const live = byId(f.id);
    if (!live || !res) return;
    const info = res.info;
    if (info.status === 'ok') { live.info = info; live.opening = 'ready'; }
    else live.opening = info.refusal;
  }

  // ---- Add a password ----
  const formError = () => (!form.password ? PASSWORD_EMPTY : form.password !== form.again ? PASSWORD_MISMATCH : null);

  async function lockAll() {
    form.submitted = true;
    if (formError()) return;
    for (const f of [...files]) {
      if (f.add.status === 'done') continue;
      f.add = { status: 'working' };
      const res = await ask<'password-add'>({ kind: 'password-add', bytes: f.bytes, password: form.password, breakSignature: form.breakSignature });
      const live = byId(f.id);
      if (!live) continue;
      if (!res) live.add = { status: 'error', message: 'Could not add the password. Your file is as it was. Try again.' };
      else if (res.result.ok) live.add = { status: 'done', name: suffixed(f.name, 'locked'), bytes: res.result.bytes };
      else live.add = { status: 'refused', refusal: res.result.refusal, message: addMessage(f.name, res.result.refusal, res.result.message) };
    }
    deps.track?.('pdf-password-added', { count: files.filter((f) => f.add.status === 'done').length });
  }
  function addMessage(name: string, refusal: string, fallback: string) {
    if (refusal === 'already-protected') return `${name} already has a password. Open it first with its password, in Remove a password, then add a new one.`;
    if (refusal === 'signed') return `${name} is digitally signed. Locking a signed PDF breaks its signature, so we've left it alone.`;
    return fallback;
  }

  function forgetPassword() {
    form.password = ''; form.again = ''; form.show = false; form.submitted = false; form.breakSignature = false;
  }

  // ---- Remove a password ----
  async function unlock(i: number, password: string) {
    const f = files[i];
    // A file that opens with no password at all holds only its author's limits: it is asked with none.
    const given = f?.opening === 'ready' ? (passwords.get(f.id) ?? '') : password;
    if (!f || (!given && f.opening !== 'ready')) return;
    f.remove = { status: 'working' };
    const res = await ask<'password-remove'>({ kind: 'password-remove', bytes: f.bytes, password: given });
    const live = byId(f.id);
    if (!live) return;
    if (!res) { live.remove = { status: 'error', message: 'Could not open the file. It is as it was. Try again.' }; return; }
    const r = res.result;
    if (r.ok) {
      live.remove = { status: 'done', name: suffixed(f.name, 'unlocked'), bytes: r.bytes };
      passwords.set(f.id, password);
      live.opening = 'ready';
    } else if (r.refusal === 'wrong-password' || r.refusal === 'password') {
      live.remove = { status: 'idle', refusal: 'wrong-password', message: 'That password didn\u2019t work. Check it and try again.' };
      live.opening = 'wrong-password';
    } else if (r.refusal === 'not-protected') {
      live.remove = { status: 'refused', refusal: r.refusal, message: `${f.name} doesn\u2019t have a password, so there is nothing to remove.` };
    } else if (r.refusal === 'locked') {
      live.remove = { status: 'refused', refusal: r.refusal, message: 'This PDF opens without a password but asks apps not to print or copy it. Scalir leaves those limits as they are.' };
    } else {
      live.remove = { status: 'refused', refusal: r.refusal, message: r.message };
    }
  }

  // ---- Hidden details ----
  async function scan(i: number) {
    const f = files[i];
    if (!f || f.details.status === 'scanning' || f.details.status === 'working') return;
    if (f.details.status === 'found' || f.details.status === 'nothing' || f.details.status === 'done') return;
    f.details.status = 'scanning';
    const res = await ask<'details-scan'>({ kind: 'details-scan', bytes: f.bytes, password: pw(f) });
    const live = byId(f.id);
    if (!live) return;
    const d = live.details;
    if (!res) { d.status = 'error'; d.message = `Could not read ${f.name}, so nothing was changed. Try saving it again from the app that made it.`; return; }
    const r = res.result;
    if (!r.ok) {
      d.status = r.refusal === 'password' || r.refusal === 'wrong-password' ? 'refused' : 'error';
      d.refusal = r.refusal;
      d.message = `Could not read ${f.name}, so nothing was changed. Try saving it again from the app that made it.`;
      return;
    }
    d.scan = r;
    d.groups = Object.fromEntries((Object.keys(r.counts) as DetailGroup[]).filter((g) => r.counts[g] > 0).map((g) => [g, TICKED_BY_DEFAULT.includes(g)]));
    d.kept = [];
    d.status = r.items.length === 0 ? 'nothing' : 'found';
  }
  async function scanAll() { for (let i = 0; i < files.length; i++) await scan(i); }

  const tickGroup = (i: number, g: DetailGroup, on: boolean) => { const f = files[i]; if (f) f.details.groups[g] = on; };
  function tickItem(i: number, id: string, on: boolean) {
    const f = files[i];
    if (!f) return;
    const k = f.details.kept.filter((x) => x !== id);
    f.details.kept = on ? k : [...k, id];
  }
  /** The items that "Remove N selected" would remove. */
  function chosenItems(f: FileState): DetailItem[] {
    const d = f.details;
    return (d.scan?.items ?? []).filter((it) => d.groups[it.group] && !d.kept.includes(it.id));
  }
  const selectedCount = (i: number) => (files[i] ? chosenItems(files[i]).length : 0);

  async function strip(i: number) {
    const f = files[i];
    if (!f || f.details.status !== 'found') return;
    const items = chosenItems(f);
    if (!items.length) return;
    const d = f.details;
    // A ticked group is chosen by name; a group with some items unticked, by the ids of the ones that stay ticked.
    const choices = (Object.keys(d.groups) as DetailGroup[]).filter((g) => d.groups[g]).flatMap((g) => {
      const all = d.scan!.items.filter((it) => it.group === g);
      const some = all.filter((it) => !d.kept.includes(it.id));
      return some.length === all.length ? [g] : some.map((it) => it.id);
    });
    d.status = 'working';
    const res = await ask<'details-strip'>({ kind: 'details-strip', bytes: f.bytes, choices, password: pw(f) });
    const live = byId(f.id);
    if (!live) return;
    const dd = live.details;
    if (!res) { dd.status = 'error'; dd.message = `Could not read ${f.name}, so nothing was changed. Try again.`; return; }
    const r = res.result;
    if (!r.ok) {
      dd.status = 'refused'; dd.refusal = r.refusal;
      dd.message = r.refusal === 'signed'
        ? `${f.name} is digitally signed. Removing any detail breaks the signature, so we've left it alone.`
        : r.refusal === 'locked'
          ? 'Its author locked this PDF against changes, so Scalir leaves it as it is.'
          : r.refusal === 'failed'
            ? 'These details can\u2019t be removed without rebuilding the file, so we\u2019ve left it as it is.'
            : `Could not read ${f.name}, so nothing was changed. Try saving it again from the app that made it.`;
      return;
    }
    dd.result = { name: suffixed(f.name, 'clean'), bytes: r.bytes, removed: r.removed, stillThere: r.stillThere, scan: r.scan, before: f.bytes.length, after: r.bytes.length, was: items };
    dd.status = 'done';
    deps.track?.('pdf-details-removed', { count: r.removed.length });
  }
  async function stripAll(from: number) {
    const src = files[from];
    if (!src) return;
    for (const [i, f] of files.entries()) {
      if (i === from || !f.details.scan) continue;
      for (const g of Object.keys(f.details.groups) as DetailGroup[]) f.details.groups[g] = !!src.details.groups[g];
    }
    for (let i = 0; i < files.length; i++) if (files[i].details.status === 'found') await strip(i);
  }

  // ---- Redact ----
  const blankFind = (): FindState => ({ text: '', matchCase: false, wholeWords: false, status: 'idle', found: 0, searched: [], pagesWithoutText: [] });

  async function openRedact(i: number) {
    const f = files[i];
    if (!f) return;
    if (redact?.file === i && redact.phase !== 'refused') return;
    undoStack = []; redoStack = [];
    redact = {
      file: i, phase: 'opening', sizes: [], page: 0, tool: null, zoom: 'fit', preview: false, marks: [], proposed: [], ticked: [],
      find: blankFind(), steps: [], breakSignature: false,
    };
    await loadRedact(f);
  }
  async function loadRedact(f: FileState) {
    const res = await ask<'info'>({ kind: 'info', bytes: f.bytes, password: pw(f) });
    const r = redact;
    if (!r || files[r.file]?.id !== f.id) return;
    if (!res) { r.phase = 'refused'; r.refusal = 'damaged'; r.message = `Could not open ${f.name}, on your device. Try again.`; return; }
    const info = res.info;
    if (info.status === 'error') {
      r.phase = 'refused'; r.refusal = info.refusal;
      r.message = info.refusal === 'damaged' ? `Could not open ${f.name}, so nothing was changed. Try saving it again from the app that made it.` : '';
      return;
    }
    f.info = info;
    f.opening = 'ready';
    if (info.locked && !pw(f)) {
      // Opens with no password but its author limited it: redaction would lift the limits.
      r.phase = 'refused'; r.refusal = 'locked'; r.message = 'Its author locked this PDF against changes, so Scalir leaves it as it is.';
      return;
    }
    r.sizes = info.sizes;
    r.phase = 'marking';
  }
  function closeRedact() { redact = null; undoStack = []; redoStack = []; }
  async function unlockRedact(password: string) {
    const r = redact;
    if (!r || !password) return;
    const f = files[r.file];
    passwords.set(f.id, password);
    r.phase = 'opening';
    const res = await ask<'info'>({ kind: 'info', bytes: f.bytes, password });
    if (redact !== r) return;
    if (!res || res.info.status === 'error') {
      passwords.delete(f.id);
      r.phase = 'refused'; r.refusal = res ? res.info.status === 'error' ? res.info.refusal : 'damaged' : 'damaged'; r.message = '';
      return;
    }
    await loadRedact(f);
  }

  const setPage = (n: number) => { if (redact) redact.page = Math.max(0, Math.min(redact.sizes.length - 1, n)); };
  const setTool = (t: RedactState['tool']) => { if (redact) redact.tool = redact.tool === t ? null : t; };
  const setZoom = (z: RedactState['zoom']) => { if (redact) redact.zoom = z; };
  const setPreview = (on: boolean) => { if (redact) redact.preview = on; };

  async function find() {
    const r = redact;
    if (!r || r.phase !== 'marking') return;
    const words = splitWords(r.find.text);
    if (!words.length) { r.find.status = 'error'; r.find.message = 'Type the words to find.'; return; }
    const f = files[r.file];
    r.find.status = 'working';
    const res = await ask<'redact-find'>({ kind: 'redact-find', bytes: f.bytes, words, matchCase: r.find.matchCase, wholeWords: r.find.wholeWords, password: pw(f) });
    if (redact !== r) return;
    if (!res) { r.find.status = 'error'; r.find.message = 'Could not search this file. Try again.'; return; }
    const out = res.result;
    if (!out.ok) {
      r.find.status = 'error';
      r.find.message = out.refusal === 'locked' ? 'Its author locked this PDF against changes, so Scalir leaves it as it is.' : 'Could not search this file. Try again.';
      return;
    }
    const marked = new Set(r.marks.map((m) => m.id));
    r.proposed = out.matches.filter((m) => !marked.has(`w:${m.id}`));
    r.ticked = r.proposed.map((m) => m.id);
    r.find.found = out.matches.length;
    r.find.searched = words;
    r.find.pagesWithoutText = out.pagesWithoutText;
    r.find.status = 'done';
    r.find.message = undefined;
  }

  const tickProposed = (id: string, on: boolean) => {
    if (!redact) return;
    redact.ticked = on ? [...new Set([...redact.ticked, id])] : redact.ticked.filter((x) => x !== id);
  };

  /** Remembers the marks as they are, so Undo can come back to them. */
  function remember() {
    if (!redact) return;
    undoStack = [...undoStack.slice(-(MAX_HISTORY - 1)), redact.marks.map((m) => ({ ...m }))];
    redoStack = [];
  }
  function markProposed(onlyTicked: boolean) {
    const r = redact;
    if (!r) return;
    const take = r.proposed.filter((m) => !onlyTicked || r.ticked.includes(m.id));
    if (!take.length) return;
    remember();
    r.marks = [...r.marks, ...take.map(markFromFound)];
    const gone = new Set(take.map((m) => m.id));
    r.proposed = r.proposed.filter((m) => !gone.has(m.id));
    r.ticked = r.ticked.filter((id) => !gone.has(id));
  }
  function addArea(page: number, rect: Rect): string {
    const r = redact!;
    remember();
    const id = `a:${++nextMark}`;
    r.marks = [...r.marks, { id, kind: 'area', page, rects: [rect] }];
    return id;
  }
  /** Moves or resizes a mark as it is dragged. The history is only taken once it is let go (commitMark). */
  function setMarkRects(id: string, rects: Rect[]) {
    const m = redact?.marks.find((x) => x.id === id);
    if (m) m.rects = rects;
  }
  const commitMark = () => remember();
  function removeMark(id: string) {
    if (!redact) return;
    remember();
    redact.marks = redact.marks.filter((m) => m.id !== id);
  }
  function removeAllMarks() {
    if (!redact || !redact.marks.length) return;
    remember();
    redact.marks = [];
  }
  function undo() {
    if (!redact || !undoStack.length) return;
    redoStack = [...redoStack, redact.marks.map((m) => ({ ...m }))];
    redact.marks = undoStack[undoStack.length - 1];
    undoStack = undoStack.slice(0, -1);
  }
  function redo() {
    if (!redact || !redoStack.length) return;
    undoStack = [...undoStack, redact.marks.map((m) => ({ ...m }))];
    redact.marks = redoStack[redoStack.length - 1];
    redoStack = redoStack.slice(0, -1);
  }

  const review = () => { if (redact?.phase === 'marking' && redact.marks.length) redact.phase = 'confirm'; };
  const backToMarks = () => {
    if (!redact) return;
    redact.phase = 'marking'; redact.result = undefined; redact.message = undefined; redact.steps = [];
  };

  function unavailable(r: RedactState, f: FileState, refusal: string) {
    r.refusal = refusal;
    if (refusal === 'signed') { r.phase = 'signed'; r.message = `${f.name} is digitally signed. Redacting it removes the signature.`; }
    else if (refusal === 'failed') { r.phase = 'cannot'; r.message = 'We couldn\u2019t remove this safely, so we\u2019ve left your file as it is.'; }
    else if (refusal === 'password' || refusal === 'wrong-password') { r.phase = 'refused'; r.message = ''; }
    else if (refusal === 'locked') { r.phase = 'refused'; r.message = 'Its author locked this PDF against changes, so Scalir leaves it as it is.'; }
    else { r.phase = 'error'; r.message = 'Could not apply the marks. Your file is as it was. Try again.'; }
  }

  async function apply(removeSignatures = false) {
    const r = redact;
    if (!r || !r.marks.length) return;
    const f = files[r.file];
    r.phase = 'applying'; r.result = undefined; r.message = undefined;
    r.steps = ['working', 'waiting', 'waiting', 'waiting', 'waiting', 'waiting'];
    const res = await ask<'redact-apply'>({
      kind: 'redact-apply', bytes: f.bytes, marks: r.marks.map(markOf), words: wordsOf(r.marks), password: pw(f), removeSignatures,
    });
    if (redact !== r) return;
    if (!res) { r.phase = 'error'; r.message = 'Could not apply the marks. Your file is as it was. Try again.'; return; }
    if (!res.result.ok) { unavailable(r, f, res.result.refusal); return; }
    await check(r, f, res.result.bytes, 'marks');
  }

  /** Reads the saved bytes from scratch. The file offered for download is these very bytes. */
  async function check(r: RedactState, f: FileState, bytes: Uint8Array, method: 'marks' | 'pictures') {
    r.steps = ['done', 'done', 'working', 'waiting', 'waiting', 'waiting'];
    const words = wordsOf(r.marks);
    const res = await ask<'redact-verify'>({ kind: 'redact-verify', bytes, words, areas: areasOf(r.marks), password: pw(f) });
    if (redact !== r) return;
    const mine = await sha256Hex(bytes);
    if (!res || res.result.sha256 !== mine) {
      r.phase = 'checkError'; r.result = undefined;
      r.message = 'We couldn\u2019t finish checking, so we haven\u2019t offered the download. Try again.';
      pendingBytes = { bytes, method };
      return;
    }
    pendingBytes = null;
    r.steps = ['done', 'done', 'done', 'done', 'done', 'done'];
    const areas = Array.isArray(res.areas) ? res.areas : null;
    r.result = { bytes, name: suffixed(f.name, 'redacted'), verify: res.result, areas, sha256: mine, method, checkedAt: new Date() };
    r.phase = passed(res.result, res.areas) ? 'passed' : 'failed';
    deps.track?.('pdf-redacted', { marks: r.marks.length, passed: r.phase === 'passed', method });
  }
  let pendingBytes: { bytes: Uint8Array; method: 'marks' | 'pictures' } | null = null;

  async function retryCheck() {
    const r = redact;
    if (!r) return;
    if (r.phase === 'checkError' && pendingBytes) { r.phase = 'applying'; await check(r, files[r.file], pendingBytes.bytes, pendingBytes.method); }
    else await apply(r.breakSignature);
  }

  async function fixAndCheck() {
    const r = redact;
    if (!r?.result) return;
    const f = files[r.file];
    const was = r.result;
    const leakWords = [...new Set(was.verify.leaks.map((l) => l.word))];
    r.phase = 'applying'; r.steps = ['working', 'waiting', 'waiting', 'waiting', 'waiting', 'waiting'];
    // Words still in the page text become marks of the new copy; the other places are cleaned by word.
    const again = leakWords.length
      ? await ask<'redact-find'>({ kind: 'redact-find', bytes: was.bytes, words: leakWords, password: pw(f) })
      : null;
    const extra = again?.result.ok ? again.result.matches.map((m) => ({ page: m.page, rects: m.rects })) : [];
    const res = await ask<'redact-apply'>({
      kind: 'redact-apply', bytes: was.bytes, marks: [...extra, ...r.marks.map(markOf)], words: wordsOf(r.marks), password: pw(f), removeSignatures: r.breakSignature,
    });
    if (redact !== r) return;
    if (!res || !res.result.ok) { r.phase = 'error'; r.message = 'Could not apply the marks. Your file is as it was. Try again.'; r.result = undefined; return; }
    await check(r, f, res.result.bytes, was.method);
  }

  async function toPictures() {
    const r = redact;
    if (!r || !r.marks.length) return;
    const f = files[r.file];
    r.phase = 'applying'; r.result = undefined; r.steps = ['working', 'waiting', 'waiting', 'waiting', 'waiting', 'waiting'];
    const res = await ask<'redact-pictures'>({
      kind: 'redact-pictures', bytes: f.bytes, marks: r.marks.map(markOf), words: wordsOf(r.marks), dpi: 150, quality: 85, password: pw(f), removeSignatures: r.breakSignature,
    });
    if (redact !== r) return;
    if (!res) { r.phase = 'error'; r.message = 'Could not turn the pages into pictures. Your file is as it was. Try again.'; return; }
    if (!res.result.ok) { unavailable(r, f, res.result.refusal); return; }
    await check(r, f, res.result.bytes, 'pictures');
  }

  // ---- Pictures of pages ----
  function dropPictures(id: number) {
    for (const [k, p] of [...pictures]) {
      if (!k.startsWith(`${id}:`)) continue;
      pictures.delete(k);
      void p.then((u) => u && URL.revokeObjectURL(u));
    }
  }
  function render(bytes: Uint8Array, password: string | undefined, page: number, max: number, prio: number): Promise<string | null> {
    return enqueue(prio, async () => {
      let png: Uint8Array | null = null;
      worker ??= deps.createWorker();
      const done = await post<'thumbs'>({ kind: 'thumbs', bytes, password, pages: [page], max }, (m) => {
        if (m.kind === 'thumb' && m.thumb.png) png = m.thumb.png;
      });
      return done && png ? URL.createObjectURL(new Blob([png as BlobPart], { type: 'image/png' })) : null;
    });
  }
  function pagePicture(fileIndex: number, page: number, max: number, prio: 'now' | 'later' = 'now') {
    const f = files[fileIndex];
    if (!f) return Promise.resolve(null);
    const key = `${f.id}:${page}:${max}`;
    let p = pictures.get(key);
    if (!p) { p = render(f.bytes, pw(f), page, max, prio === 'now' ? NOW : LATER); pictures.set(key, p); }
    return p;
  }

  function outputs(pill: 'add' | 'remove' | 'details') {
    return files.flatMap((f) => {
      const j = pill === 'details' ? (f.details.result ? { name: f.details.result.name, bytes: f.details.result.bytes } : null)
        : (pill === 'add' ? f.add : f.remove).status === 'done' ? { name: (pill === 'add' ? f.add : f.remove).name!, bytes: (pill === 'add' ? f.add : f.remove).bytes! } : null;
      return j ? [j] : [];
    });
  }

  function destroy() {
    dead = true;
    for (const stop of [...stops]) stop();
    worker?.terminate();
    worker = null;
    for (const p of pictures.values()) void p.then((u) => u && URL.revokeObjectURL(u));
    pictures.clear();
    passwords.clear();
    forgetPassword();
    files = [];
    redact = null;
  }

  return {
    get files() { return files; },
    get form() { return form; },
    get redact() { return redact; },
    get formError() { return formError(); },
    knows: (i) => !!files[i] && passwords.has(files[i].id),
    passwordFor: (i) => (files[i] ? passwords.get(files[i].id) : undefined),
    get canUndo() { return undoStack.length > 0; },
    get canRedo() { return redoStack.length > 0; },
    sync, lockAll, unlock, forgetPassword,
    scan, scanAll, tickGroup, tickItem, selectedCount, strip, stripAll,
    openRedact, closeRedact, unlockRedact, setPage, setTool, setZoom, setPreview, find, tickProposed, markProposed,
    addArea, setMarkRects, commitMark, removeMark, removeAllMarks, undo, redo, review, backToMarks,
    apply, retryCheck, fixAndCheck, toPictures,
    page: pagePicture, pictureOf: (bytes, password, page, max) => render(bytes, password, page, max, NOW),
    outputs, destroy,
  };
}
