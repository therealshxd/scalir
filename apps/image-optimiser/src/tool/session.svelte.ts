// The tool's state and run logic, shared by the embed and the full app. Adding files runs them
// straight away; changing the goal or format re-runs at once, and fine-tune edits re-run after
// a short pause. File names never re-run anything: every row's name is made here from its
// original name, its output format and the current naming settings. The run, cancel, notice and
// sequential-numbering logic comes from the old src/lib/Tool.svelte, which stays as it is for the
// old site.
import { SUPPORTED_EXT, extOf, extForFmt, fmtFromMime, detectFormat } from '../core/rules';
import { stripMetadata } from '../core/metadata';
import { withSequenceNumber, makeOutName, type NameOptions } from '../core/naming';
import { goalById, type Goal, type GoalId } from '../core/goals';
import type { Options, OptimiseResult, OutputFormat, ResizeMode } from '../core/types';
import type { Preset } from '../core/presets';
import {
  DEFAULT_UI_OPTS, loadSettings, saveSettings, hasSavedSettings, loadCustomPresets,
  saveCustomPresets, type UiOpts,
} from '../lib/persist';
import type { PoolJob } from '../lib/workerPool';
import { mergePresets } from './handover';
import { validPresets } from './presets';
import type { StartSettings } from './start';

export interface PoolLike { submit(job: PoolJob): Promise<OptimiseResult | null>; terminate(): void }

export interface SessionDeps {
  createPool: () => PoolLike;          // real: () => new WorkerPool(defaultPoolSize())
  persist: boolean;                    // false on landing pages
  start?: StartSettings;               // from the section or the URL
  track: (event: string, data?: Record<string, unknown>) => void;
  rerunDelayMs?: number;               // default 300, for fine-tune typing
  // The original size of the images that finished OK in a batch, each file once ever (the tally
  // kept on this device, never sent anywhere). Called once when a batch ends, not per file.
  onConverted?: (originalBytes: number) => void;
}

/**
 * A row's result. `rev` is new each time a run or a per-image choice writes the row, and stays
 * the same while only its name changes: a compare view opened on one result keys on it, so a
 * re-run that hands back the same bytes (a kept original) still counts as a new result.
 */
export type RowResult = OptimiseResult & { kept?: boolean; larger?: boolean; rev?: number };

/**
 * Which result a compare view shows: changes when a run or a per-image choice writes the row,
 * never when only its name changes. 'none' while the row has nothing to compare.
 */
export function resultKey(r: RowResult | undefined): string {
  return r?.outBytes && r.rev !== undefined ? `r${r.rev}` : 'none';
}

export interface Totals { before: number; after: number; savedPct: number; done: number; count: number }

type Queued = { name: string; bytes: Uint8Array; size: number };

export interface Session {
  readonly opts: UiOpts; readonly queue: Queued[];
  readonly results: (RowResult | undefined)[]; readonly processing: boolean;
  readonly formatChosen: boolean;              // the visitor picked the format (not the goal)
  readonly notice: string; readonly totals: Totals; readonly customPresets: Preset[];
  addFiles(files: File[]): Promise<void>;      // filters non-images, then runs
  setGoal(id: GoalId): void;                   // applies goal settings, re-runs now
  setFormat(f: OutputFormat): void;            // re-runs now
  update(patch: Partial<UiOpts>): void;        // validates, clears goal if a goal field changed, re-runs after rerunDelayMs
  run(): Promise<void>; cancel(): void; reset(): void;
  commitOne(i: number, r: OptimiseResult): void;   // per-image quality from compare
  applyPreset(p: Preset): void; savePreset(name: string, blurb: string): void; deletePreset(id: string): void;
  importHandover(m: { files: File[]; settings: Partial<UiOpts>; presets: Preset[] }): Promise<void>;
  destroy(): void;
}

const MB = 1024 * 1024;
const FORMATS: readonly OutputFormat[] = ['auto', 'jpeg', 'png', 'webp', 'avif'];
const RESIZE_MODES: readonly ResizeMode[] = ['longest', 'width', 'height', 'percent'];
// Fields a goal sets: changing one by hand means the settings no longer match the goal.
const GOAL_FIELDS: readonly (keyof UiOpts)[] = [
  'resizeMode', 'maxDim', 'maxMB', 'outputFormat', 'qualityFloor', 'allowWebp',
];
// Panel state only: never sent to the worker, so changing it needs no re-run.
const VIEW_FIELDS: readonly (keyof UiOpts)[] = ['presetsOpen', 'settingsOpen', 'advancedOpen'];
// File names: applied to the finished rows in `results`, so changing one needs no re-run either.
const NAME_FIELDS: readonly (keyof UiOpts)[] = ['prefix', 'rename', 'suffix', 'lowercase', 'slugify', 'sequential'];

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif',
  gif: 'image/gif', bmp: 'image/bmp', tif: 'image/tiff', tiff: 'image/tiff',
  heic: 'image/heic', heif: 'image/heic',
};

const WEB_EXT = ['jpg', 'jpeg', 'png', 'webp', 'avif'];

const isImage = (name: string) => SUPPORTED_EXT.includes(extOf(name));

// A typed prefix, new name or suffix never makes a path or a hidden file: no slashes, and no dots
// at the start.
const cleanPart = (s: string) => s.replace(/[/\\]/g, '').replace(/^\.+/, '');

/** The naming settings as the output names use them, cleaned. */
export function nameOptions(o: Pick<UiOpts, 'prefix' | 'rename' | 'suffix' | 'lowercase' | 'slugify'>): NameOptions {
  return {
    prefix: cleanPart(o.prefix), rename: cleanPart(o.rename), suffix: cleanPart(o.suffix),
    lowercase: o.lowercase, slugify: o.slugify,
  };
}

/**
 * Every row's output name, from its original name, the format it was saved in and the naming
 * settings, numbered by queue index when sequential. Two rows that would get the same name (the
 * same photo as JPG and PNG, saved as WebP) are told apart: the later ones get -2, -3 and so on,
 * compared without case, as Windows and macOS folders do. Rows without a result are undefined.
 */
export function outNames(
  names: readonly string[], rows: readonly (OptimiseResult | undefined)[], o: NameOptions, sequential: boolean,
): (string | undefined)[] {
  const taken = new Set<string>();
  const out: (string | undefined)[] = [];
  for (let i = 0; i < names.length; i++) {
    const r = rows[i];
    if (!r || r.status !== 'ok') { out.push(undefined); continue; }
    let name = makeOutName(names[i], o, r.converted ? extForFmt(fmtFromMime(r.outType)) : null);
    name = name.replace(/^\.+/, '');
    if (sequential) name = withSequenceNumber(name, i + 1, names.length);
    let unique = name;
    for (let n = 2; taken.has(unique.toLowerCase()); n++) unique = withSuffix(name, `-${n}`);
    taken.add(unique.toLowerCase());
    out.push(unique);
  }
  return out;
}

function withSuffix(name: string, add: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? `${name.slice(0, dot)}${add}${name.slice(dot)}` : `${name}${add}`;
}

// One field of a patch, checked against the defaults' type and the field's own range. Returns
// false for anything that should be ignored, keeping the last valid value.
function validField(k: keyof UiOpts, v: unknown): boolean {
  if (k === 'goal') return v === null || (typeof v === 'string' && !!goalById(v));
  if (typeof v !== typeof DEFAULT_UI_OPTS[k]) return false;
  if (typeof v === 'number' && !Number.isFinite(v)) return false;
  switch (k) {
    case 'maxDim': case 'targetW': case 'targetH': return (v as number) >= 1;
    case 'maxMB': return (v as number) >= 0.1;
    case 'percent': return (v as number) > 0 && (v as number) <= 100;
    case 'qualityFloor': return (v as number) >= 1 && (v as number) <= 100;
    case 'outputFormat': return FORMATS.includes(v as OutputFormat);
    case 'resizeMode': return RESIZE_MODES.includes(v as ResizeMode);
    default: return true;
  }
}

// Copies only known, valid keys: patches can come from another browser tab (handover).
function sanitise(patch: Partial<UiOpts>): Partial<UiOpts> {
  const out: Partial<UiOpts> = {};
  if (!patch || typeof patch !== 'object') return out;
  for (const k of Object.keys(DEFAULT_UI_OPTS) as (keyof UiOpts)[]) {
    if (!Object.prototype.hasOwnProperty.call(patch, k)) continue;
    const v = patch[k];
    if (validField(k, v)) (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

function initialOpts(deps: SessionDeps): UiOpts {
  const { start, persist } = deps;
  let o: UiOpts = { ...DEFAULT_UI_OPTS, ...goalById('web')!.settings, goal: 'web' };
  // Saved settings are shared with the old site, which can store null for an emptied field:
  // only valid values are kept, the rest stay at the Website goal's.
  if (persist && hasSavedSettings()) o = { ...o, ...sanitise(loadSettings()) };
  const goal = start?.goal ? goalById(start.goal) : undefined;
  if (goal) o = { ...o, ...goal.settings, goal: goal.id };
  if (start?.format && FORMATS.includes(start.format)) o.outputFormat = start.format;
  if (start?.settings && typeof start.settings === 'object') {
    const s = start.settings;
    const clean = sanitise({
      ...(s.maxDim != null ? { maxDim: s.maxDim } : {}),
      ...(s.maxMB != null ? { maxMB: s.maxMB } : {}),
      ...(s.qualityFloor != null ? { qualityFloor: s.qualityFloor } : {}),
    });
    const before = o;
    o = { ...o, ...clean };
    // A goal owns these fields: changing one of them means the settings are no longer the goal's.
    if (o.goal && GOAL_FIELDS.some((k) => o[k] !== before[k])) o.goal = null;
  }
  return o;
}

export function createSession(deps: SessionDeps): Session {
  const { createPool, persist, track } = deps;
  const rerunDelayMs = deps.rerunDelayMs ?? 300;

  const opts = $state<UiOpts>(initialOpts(deps));
  let queue = $state.raw<Queued[]>([]);
  // Raw worker results, index-aligned to `queue` so out-of-order completions keep their place.
  // Sequential numbering is added in `results`, from the queue index (never the worker id).
  let raw = $state.raw<(RowResult | undefined)[]>([]);
  const startGoal = goalById(opts.goal ?? '');
  // True once the visitor picks the format themselves; false while it comes from the goal.
  let formatChosen = $state(
    !!(deps.start?.format && FORMATS.includes(deps.start.format)) ||
    !(startGoal && opts.outputFormat === startGoal.settings.outputFormat),
  );
  let processing = $state(false);
  let notice = $state('');
  // Malformed entries (older builds share this storage) are dropped, never shown.
  let customPresets = $state.raw<Preset[]>(validPresets(loadCustomPresets()));

  // The rows as shown and saved: the raw results with their names made from the current naming
  // settings (see outNames), so a name change keeps every finished row and per-image choice.
  const results = $derived.by(() => {
    const names = outNames(queue.map((q) => q.name), raw, nameOptions(opts), opts.sequential);
    return raw.map((r, i) => (r && names[i] !== undefined && names[i] !== r.outName ? { ...r, outName: names[i]! } : r));
  });

  const totals = $derived.by<Totals>(() => {
    let before = 0, after = 0, done = 0;
    for (const r of raw) {
      if (!r) continue;
      done++;
      if (r.status === 'error') continue; // nothing was written, so no size to count
      before += r.origBytes;
      after += r.newBytes;
    }
    const savedPct = before > 0 ? Math.round((1 - after / before) * 100) : 0;
    return { before, after, savedPct, done, count: queue.length };
  });

  // Every run takes a new generation; a result from an older one is thrown away, so a
  // cancelled run can never write into the rows of the run that replaced it.
  let gen = 0;
  let activePool: PoolLike | null = null;
  // Rows replaced by hand (commitOne) while a run is going: the run must not overwrite them.
  let edited = new Set<number>();
  let rev = 0; // RowResult.rev: one per write
  let timer: ReturnType<typeof setTimeout> | null = null;
  let destroyed = false;

  // Files already added to the tally: a re-run with another goal or format, a per-image quality and
  // a failure never add again. Keyed by the queue entry itself, which a re-run keeps.
  const counted = new WeakSet<Queued>();
  function countFinished() {
    if (!deps.onConverted) return;
    let sum = 0;
    queue.forEach((item, i) => {
      const r = raw[i];
      if (r && r.status === 'ok' && !counted.has(item)) { counted.add(item); sum += item.size; }
    });
    if (sum > 0) deps.onConverted(sum);
  }

  function saveOpts() { if (persist) saveSettings($state.snapshot(opts) as UiOpts); }
  // Presets are shared by every tab on this device. Each change starts from what is stored now
  // (another tab may have added some since this one loaded), merged by id with this tab's own, so
  // an older tab never wipes out presets a newer one saved.
  function changePresets(change: (list: Preset[]) => Preset[]) {
    let base = customPresets;
    if (persist) {
      const stored = validPresets(loadCustomPresets());
      const ids = new Set(stored.map((p) => p.id));
      base = [...stored, ...customPresets.filter((p) => !ids.has(p.id))];
    }
    customPresets = change(base);
    if (persist) saveCustomPresets(customPresets);
  }
  function clearTimer() { if (timer !== null) { clearTimeout(timer); timer = null; } }

  // What the worker's output depends on (the names are made in `results`).
  function runOpts(): Partial<Options> {
    return {
      resizeMode: opts.resizeMode, maxDim: opts.maxDim, targetW: opts.targetW,
      targetH: opts.targetH, percent: opts.percent,
      maxBytes: Math.round(opts.maxMB * MB),
      allowWebp: opts.allowWebp, qualityFloor: opts.qualityFloor, outputFormat: opts.outputFormat,
    };
  }

  function buildOpts(): Partial<Options> {
    return { ...runOpts(), ...nameOptions(opts) };
  }

  // Writes one row with a new rev.
  function put(i: number, r: RowResult) {
    const next = raw.slice(); next.length = queue.length; next[i] = { ...r, rev: ++rev }; raw = next;
  }

  // Stop the running batch, if any, without a notice.
  function stopActive() {
    gen++;
    activePool?.terminate();
    activePool = null;
    processing = false;
  }

  // Throw away every result so the whole queue runs again with the current settings.
  function invalidate() {
    stopActive();
    raw = new Array(queue.length);
    edited = new Set();
  }

  // The one place a worker result becomes a row. A goal's format never makes an image bigger:
  // an unresized result that is not smaller is swapped for the original. A format the visitor
  // picked stands, and is flagged when larger. commitOne (an explicit choice) never calls this.
  function finalise(r: OptimiseResult, item: Queued, chosen: boolean): RowResult {
    if (r.status !== 'ok' || r.resized || r.newBytes < r.origBytes) return r;
    // Only web-friendly originals are kept: keeping a HEIC or TIFF would defeat the goal.
    const keepable = WEB_EXT.includes(extOf(item.name));
    // The original's picture, without its metadata (EXIF, GPS, XMP). A file that cannot be
    // stripped safely is not kept: the converted result stands.
    const fmt = keepable ? detectFormat(item.name, item.bytes) : null;
    const clean = fmt ? stripMetadata(fmt, item.bytes) : null;
    if (chosen || !clean) return { ...r, larger: r.newBytes > r.origBytes };
    return {
      ...r, kept: true, converted: false, action: 'kept original', outBytes: clean, outType: MIME_BY_EXT[extOf(item.name)] ?? r.outType,
      newBytes: clean.length, newDims: r.origDims, // its name, with the original extension, comes from `results`
    };
  }

  // Run every queued image that has no result yet.
  async function processPending(): Promise<void> {
    if (destroyed) return;
    const pending: number[] = [];
    for (let i = 0; i < queue.length; i++) if (!raw[i]) pending.push(i);
    if (!pending.length) return;
    const my = ++gen;
    const o = buildOpts();
    const chosen = formatChosen;
    const items = queue;
    if (raw.length !== items.length) { const next = raw.slice(); next.length = items.length; raw = next; }
    track('optimise', { images: pending.length });
    processing = true;
    const pool = createPool();
    activePool = pool;
    await Promise.all(pending.map(async (i) => {
      const item = items[i];
      const r = await pool.submit({ name: item.name, bytes: item.bytes, opts: o });
      if (!r || my !== gen || edited.has(i)) return; // null = cancelled; stale = replaced run
      put(i, finalise(r, item, chosen));
    }));
    if (my !== gen) return; // a newer run (or cancel) owns the state now
    pool.terminate();
    activePool = null;
    processing = false;
    countFinished(); // the batch is over: one update, not one per file
  }

  function rerunNow(): Promise<void> {
    clearTimer();
    if (!queue.length) return Promise.resolve();
    notice = '';
    invalidate();
    return processPending();
  }

  function scheduleRerun() {
    clearTimer();
    if (!queue.length || destroyed) return;
    timer = setTimeout(() => { timer = null; void rerunNow(); }, rerunDelayMs);
  }

  // Apply valid fields; returns which kinds of field changed.
  function applyPatch(patch: Partial<UiOpts>) {
    const clean = sanitise(patch);
    let changed = false, goalField = false, runField = false;
    for (const k of Object.keys(clean) as (keyof UiOpts)[]) {
      if (opts[k] === clean[k]) continue;
      (opts as unknown as Record<string, unknown>)[k] = clean[k];
      changed = true;
      if (GOAL_FIELDS.includes(k)) goalField = true;
      if (!VIEW_FIELDS.includes(k) && !NAME_FIELDS.includes(k) && k !== 'goal') runField = true;
    }
    return { changed, goalField, runField };
  }

  function applyGoal(goal: Goal) {
    Object.assign(opts, goal.settings);
    opts.goal = goal.id;
  }

  async function addFiles(files: File[]): Promise<void> {
    if (destroyed) return;
    notice = '';
    const imgs = files.filter((f) => isImage(f.name));
    const skipped = files.length - imgs.length;
    if (skipped > 0) {
      notice = skipped === 1 ? '1 non-image file ignored.' : `${skipped} non-image files ignored.`;
    }
    if (!imgs.length) return;
    const loaded: Queued[] = [];
    for (const f of imgs) {
      const bytes = new Uint8Array(await f.arrayBuffer());
      loaded.push({ name: f.name, bytes, size: bytes.length });
    }
    if (destroyed) return;
    queue = [...queue, ...loaded];
    track('images-added', { count: loaded.length });
    // A run already going doesn't know about the new files: restart it for everything
    // still without a result (finished rows are kept).
    if (processing) stopActive();
    if (timer !== null) { invalidate(); clearTimer(); } // a settings change is waiting: apply it now
    const next = raw.slice(); next.length = queue.length; raw = next;
    await processPending();
  }

  function setGoal(id: GoalId) {
    const goal = goalById(id);
    if (!goal) return;
    // The goal already in force, with its own format: nothing changes, nothing runs.
    const same = opts.goal === id && !formatChosen &&
      (Object.keys(goal.settings) as (keyof typeof goal.settings)[]).every((k) => opts[k] === goal.settings[k]);
    if (same) return;
    applyGoal(goal);
    formatChosen = false;
    track('goal', { goal: id });
    saveOpts();
    void rerunNow();
  }

  function setFormat(f: OutputFormat) {
    if (!FORMATS.includes(f) || f === opts.outputFormat) return;
    opts.outputFormat = f;
    formatChosen = true;
    track('format', { format: f });
    saveOpts();
    void rerunNow();
  }

  function update(patch: Partial<UiOpts>) {
    // The goal is set through setGoal, which also applies its settings.
    const { goal: _ignored, ...rest } = (patch ?? {}) as Partial<UiOpts>;
    const changedFormat = validField('outputFormat', rest.outputFormat) && rest.outputFormat !== opts.outputFormat;
    const { changed, goalField, runField } = applyPatch(rest);
    if (!changed) return;
    if (goalField) opts.goal = null;
    if (changedFormat) formatChosen = true;
    saveOpts();
    if (runField) scheduleRerun();
  }

  function run(): Promise<void> { return rerunNow(); }

  function cancel() {
    if (!processing) return;
    clearTimer();
    const done = totals.done;
    stopActive();
    countFinished(); // what finished before the stop still counts
    notice = `Cancelled. Optimised ${done} of ${queue.length}.`;
  }

  function reset() {
    clearTimer();
    stopActive();
    queue = [];
    raw = [];
    edited = new Set();
    notice = '';
  }

  function commitOne(i: number, r: OptimiseResult) {
    if (!Number.isInteger(i) || i < 0 || i >= queue.length) return;
    put(i, r);
    edited = new Set(edited).add(i);
  }

  function applyPreset(p: Preset) {
    const { changed } = applyPatch({
      resizeMode: 'longest', // presets are longest-side snapshots
      maxDim: p.opts.maxDim,
      maxMB: p.opts.maxBytes / MB,
      outputFormat: p.opts.outputFormat,
      qualityFloor: p.opts.qualityFloor,
      allowWebp: p.opts.allowWebp,
    });
    opts.goal = null;
    formatChosen = true;
    saveOpts();
    if (changed) void rerunNow();
  }

  function savePreset(name: string, blurb: string) {
    const n = name.trim();
    if (!n) return;
    const preset: Preset = {
      id: 'custom-' + Date.now(),
      name: n,
      blurb: blurb.trim(),
      savings: '',
      origin: 'custom',
      opts: {
        maxDim: opts.maxDim,
        maxBytes: Math.round(opts.maxMB * MB),
        outputFormat: opts.outputFormat,
        qualityFloor: opts.qualityFloor,
        allowWebp: opts.allowWebp,
      },
    };
    changePresets((list) => [...list, preset]);
  }

  function deletePreset(id: string) {
    changePresets((list) => list.filter((p) => p.id !== id));
  }

  async function importHandover(m: { files: File[]; settings: Partial<UiOpts>; presets: Preset[] }) {
    const { changed, runField } = applyPatch(m.settings);
    const g = goalById(opts.goal ?? '');
    formatChosen = !(g && opts.outputFormat === g.settings.outputFormat);
    if (changed) saveOpts();
    const incoming = validPresets(m.presets);
    if (mergePresets(customPresets, incoming).length !== customPresets.length) {
      changePresets((list) => mergePresets(list, incoming));
    }
    if (runField && queue.length) invalidate();
    await addFiles(Array.isArray(m.files) ? m.files : []);
    if (runField && !processing) await processPending();
  }

  function destroy() {
    destroyed = true;
    clearTimer();
    stopActive();
  }

  return {
    get opts() { return opts; },
    get queue() { return queue; },
    get results() { return results; },
    get processing() { return processing; },
    get formatChosen() { return formatChosen; },
    get notice() { return notice; },
    get totals() { return totals; },
    get customPresets() { return customPresets; },
    addFiles, setGoal, setFormat, update, run, cancel, reset, commitOne,
    applyPreset, savePreset, deletePreset, importHandover, destroy,
  };
}
