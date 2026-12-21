import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { jpeg as jpegFx, jpegOfSize, png as pngFx, GPS_TEXT, bytesContain } from './fixtures';
import { describeSettings } from '../src/core/goals';
import { createSession, resultKey, type PoolLike, type Session, type SessionDeps } from '../src/tool/session.svelte';
import { saveSettings, saveCustomPresets, loadSettings, loadCustomPresets, DEFAULT_UI_OPTS } from '../src/lib/persist';
import type { PoolJob } from '../src/lib/workerPool';
import type { OptimiseResult } from '../src/core/types';
import type { Preset } from '../src/core/presets';

// In-memory localStorage (the node env has none); persist.ts reads it lazily.
class MemStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  get length() { return this.m.size; }
}

function mkResult(job: PoolJob, over: Partial<OptimiseResult> = {}): OptimiseResult {
  return {
    name: job.name, outName: 'scaled_' + job.name, status: 'ok', action: '', resized: false,
    compressed: true, converted: false, origDims: [10, 10], newDims: [10, 10],
    origBytes: job.bytes.length, newBytes: Math.floor(job.bytes.length / 2), outType: 'image/jpeg',
    message: '', ...over,
  };
}

// A pool that answers each job straight away (on a microtask).
class InstantPool implements PoolLike {
  jobs: PoolJob[] = [];
  terminated = false;
  constructor(private answer: (job: PoolJob) => OptimiseResult = (j) => mkResult(j)) {}
  submit(job: PoolJob) { this.jobs.push(job); return Promise.resolve(this.answer(job)); }
  terminate() { this.terminated = true; }
}

// A pool whose jobs only finish when the test says so. Like a misbehaving real pool it does
// NOT settle jobs on terminate(), so a "late" result from a cancelled run can be simulated.
class SlowPool implements PoolLike {
  pending: { job: PoolJob; resolve: (r: OptimiseResult | null) => void }[] = [];
  jobs: PoolJob[] = [];
  terminated = false;
  submit(job: PoolJob) {
    this.jobs.push(job);
    return new Promise<OptimiseResult | null>((resolve) => this.pending.push({ job, resolve }));
  }
  terminate() { this.terminated = true; }
  finishAll(over: Partial<OptimiseResult> = {}) {
    for (const p of this.pending.splice(0)) p.resolve(mkResult(p.job, over));
  }
}

const file = (name: string, size = 100) => new File([new Uint8Array(size)], name);

// Fake timers only replace setTimeout/clearTimeout, so a real setImmediate can flush the
// async work (File.arrayBuffer, pool promises) between steps.
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };

let storage: MemStorage;
let sessions: Session[] = [];

function make(over: Partial<SessionDeps> & { pools?: PoolLike[] } = {}) {
  const pools: PoolLike[] = over.pools ?? [];
  const createPool = vi.fn(() => {
    const p = pools.length ? pools.shift()! : new InstantPool();
    created.push(p);
    return p;
  });
  const created: PoolLike[] = [];
  const track = vi.fn();
  const s = createSession({ createPool, persist: true, track, ...over });
  sessions.push(s);
  return { s, createPool, created, track };
}

beforeEach(() => {
  storage = new MemStorage();
  (globalThis as any).localStorage = storage;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  for (const s of sessions) s.destroy();
  sessions = [];
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('session', () => {
  test('new visitor starts on Website', () => {
    const { s } = make();
    expect(s.opts.goal).toBe('web');
    expect(s.opts.maxDim).toBe(1920);
    expect(s.opts.outputFormat).toBe('webp');
  });

  test('saved settings are used when there are no start settings', () => {
    saveSettings({ ...DEFAULT_UI_OPTS, maxDim: 500, goal: null });
    const { s } = make();
    expect(s.opts.maxDim).toBe(500);
    expect(s.opts.goal).toBe(null);
  });

  test('invalid saved settings are replaced on load', async () => {
    // The old site saves on every change, so an emptied number field can be stored as null.
    storage.setItem('scalir:settings:v1', JSON.stringify({
      maxDim: null, maxMB: 0, qualityFloor: null, outputFormat: 'gif', goal: 'bogus', prefix: 'keep_',
    }));
    const pool = new InstantPool();
    const { s } = make({ pools: [pool] });
    expect(s.opts.goal).toBe('web');
    expect(s.opts.maxDim).toBe(1920);
    expect(s.opts.maxMB).toBe(1);
    expect(s.opts.qualityFloor).toBe(60);
    expect(s.opts.outputFormat).not.toBe('gif');
    expect(s.opts.prefix).toBe('keep_'); // valid saved values still apply
    await s.addFiles([file('a.jpg')]);
    expect(pool.jobs[0].opts.maxDim).toBe(1920);
    expect(pool.jobs[0].opts.maxBytes).toBe(1024 * 1024);
    expect(pool.jobs[0].opts.qualityFloor).toBe(60);
  });

  test('start settings win over saved ones', () => {
    saveSettings({ ...DEFAULT_UI_OPTS, maxDim: 500 });
    const { s } = make({ start: { goal: 'email' } });
    expect(s.opts.maxDim).toBe(1600);
    expect(s.opts.outputFormat).toBe('jpeg');
    expect(s.opts.goal).toBe('email');

    const { s: s2 } = make({ start: { format: 'png' } });
    expect(s2.opts.outputFormat).toBe('png');
  });

  test('adding files runs them without a button', async () => {
    const pool = new InstantPool();
    const { s, track } = make({ pools: [pool] });
    await s.addFiles([file('a.jpg'), file('b.png')]);
    expect(pool.jobs).toHaveLength(2);
    expect(s.totals.done).toBe(2);
    expect(s.totals.count).toBe(2);
    expect(s.processing).toBe(false);
    expect(s.results.map((r) => r?.name)).toEqual(['a.jpg', 'b.png']);
    expect(track).toHaveBeenCalledWith('images-added', { count: 2 });
  });

  test('non-images are ignored with a notice', async () => {
    const pool = new InstantPool();
    const { s } = make({ pools: [pool] });
    await expect(s.addFiles([file('a.jpg'), file('report.pdf')])).resolves.toBeUndefined();
    expect(pool.jobs).toHaveLength(1);
    expect(pool.jobs[0].name).toBe('a.jpg');
    expect(s.notice).toBe('1 non-image file ignored.');
    expect(s.queue).toHaveLength(1);

    await s.addFiles([file('x.pdf'), file('y.txt'), file('c.jpg')]);
    expect(s.notice).toBe('2 non-image files ignored.');
  });

  test('changing goal mid-run cancels and re-runs once', async () => {
    const first = new SlowPool();
    const second = new SlowPool();
    const { s, createPool } = make({ pools: [first, second] });
    const adding = s.addFiles([file('a.jpg'), file('b.jpg'), file('c.jpg')]);
    await flush();
    expect(first.jobs).toHaveLength(3);
    expect(s.processing).toBe(true);

    s.setGoal('social');
    expect(first.terminated).toBe(true);
    expect(createPool).toHaveBeenCalledTimes(2);
    await flush();
    expect(second.jobs).toHaveLength(3);
    expect(second.jobs.every((j) => j.opts.maxDim === 1080)).toBe(true);

    // A late answer from the cancelled pool must not land in the results.
    first.finishAll({ action: 'old' });
    await flush();
    expect(s.results.every((r) => r === undefined)).toBe(true);

    second.finishAll({ action: 'new' });
    await adding;
    await flush();
    expect(s.results.map((r) => r?.action)).toEqual(['new', 'new', 'new']);
    expect(s.processing).toBe(false);
    expect(createPool).toHaveBeenCalledTimes(2);
  });

  test('changing format mid-run cancels and re-runs once', async () => {
    const first = new SlowPool();
    const second = new SlowPool();
    const { s, createPool } = make({ pools: [first, second] });
    void s.addFiles([file('a.jpg'), file('b.jpg')]);
    await flush();
    s.setFormat('png');
    expect(first.terminated).toBe(true);
    await flush();
    expect(createPool).toHaveBeenCalledTimes(2);
    expect(second.jobs.every((j) => j.opts.outputFormat === 'png')).toBe(true);
    first.finishAll({ action: 'old' });
    second.finishAll({ action: 'new' });
    await flush();
    expect(s.results.map((r) => r?.action)).toEqual(['new', 'new']);
    expect(s.opts.goal).toBe('web'); // the format row is separate from the goal
  });

  test('goal or format change with an empty queue only changes settings', () => {
    const { s, createPool } = make();
    s.setGoal('email');
    s.setFormat('avif');
    expect(createPool).not.toHaveBeenCalled();
    expect(s.opts.outputFormat).toBe('avif');
  });

  test('fine-tune re-runs after a pause', async () => {
    const { s, createPool, created } = make();
    await s.addFiles([file('a.jpg')]);
    expect(createPool).toHaveBeenCalledTimes(1);

    s.update({ maxDim: 1200 });
    vi.advanceTimersByTime(100);
    s.update({ maxDim: 1200 });
    vi.advanceTimersByTime(199);
    expect(createPool).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(createPool).toHaveBeenCalledTimes(2);
    await flush();
    vi.advanceTimersByTime(1000);
    expect(createPool).toHaveBeenCalledTimes(2);
    expect((created[1] as InstantPool).jobs[0].opts.maxDim).toBe(1200);
    expect(s.opts.goal).toBe(null);
    expect(s.opts.maxDim).toBe(1200);
  });

  test('typing restarts the pause', async () => {
    const { s, createPool, created } = make();
    await s.addFiles([file('a.jpg')]);
    s.update({ maxDim: 1 });
    vi.advanceTimersByTime(200);
    s.update({ maxDim: 12 });
    vi.advanceTimersByTime(200);
    s.update({ maxDim: 120 });
    vi.advanceTimersByTime(299);
    expect(createPool).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(createPool).toHaveBeenCalledTimes(2);
    await flush();
    expect((created[1] as InstantPool).jobs[0].opts.maxDim).toBe(120);
  });

  test('naming fields do not clear the goal', () => {
    const { s } = make();
    s.update({ prefix: 'web_', sequential: true });
    expect(s.opts.goal).toBe('web');
    expect(s.opts.prefix).toBe('web_');
    s.update({ maxDim: 1920 }); // same value as the goal: not a change
    expect(s.opts.goal).toBe('web');
  });

  test('invalid fine-tune values are kept at the last valid one', async () => {
    const { s, createPool } = make();
    await s.addFiles([file('a.jpg')]);
    s.update({ maxDim: 0 });
    s.update({ maxMB: -1 });
    s.update({ maxMB: NaN });
    s.update({ maxDim: '' as unknown as number });
    s.update({ maxMB: 0.05 });
    expect(s.opts.maxDim).toBe(1920);
    expect(s.opts.maxMB).toBe(1);
    expect(s.opts.goal).toBe('web');
    vi.advanceTimersByTime(1000);
    expect(createPool).toHaveBeenCalledTimes(1);

    s.update({ maxMB: 0.1 }); // the lowest valid value is accepted
    expect(s.opts.maxMB).toBe(0.1);
  });

  test('persist false never writes storage', async () => {
    saveSettings({ ...DEFAULT_UI_OPTS, maxDim: 500 });
    saveCustomPresets([]);
    const setItem = vi.spyOn(storage, 'setItem');
    const { s } = make({ persist: false });
    expect(s.opts.goal).toBe('web'); // saved settings are not loaded on a landing page
    await s.addFiles([file('a.jpg')]);
    s.setGoal('email');
    s.setFormat('png');
    s.update({ maxDim: 800, prefix: 'x_' });
    vi.advanceTimersByTime(1000);
    s.savePreset('Mine', 'blurb');
    s.deletePreset(s.customPresets[0].id);
    s.applyPreset((await import('../src/core/presets')).PRESETS[0]);
    await s.importHandover({ files: [], settings: { maxDim: 900 }, presets: [] });
    expect(setItem).not.toHaveBeenCalled();
    expect(loadSettings().maxDim).toBe(500);
  });

  test('persist true saves settings', () => {
    const { s } = make();
    s.setGoal('tiny');
    expect(loadSettings().goal).toBe('tiny');
    expect(loadSettings().maxDim).toBe(1000);
    s.update({ maxMB: 2 });
    expect(loadSettings().maxMB).toBe(2);
    s.savePreset('Mine', 'for me');
    expect(loadCustomPresets().map((p) => p.name)).toEqual(['Mine']);
  });

  test('totals', async () => {
    const pool = new SlowPool();
    const { s } = make({ pools: [pool] });
    void s.addFiles([file('a.jpg'), file('b.jpg')]);
    await flush();
    pool.pending[0].resolve(mkResult(pool.pending[0].job, { origBytes: 1000, newBytes: 200 }));
    pool.pending[1].resolve(mkResult(pool.pending[1].job, { origBytes: 3000, newBytes: 800 }));
    await flush();
    expect(s.totals).toEqual({ before: 4000, after: 1000, savedPct: 75, done: 2, count: 2 });
  });

  test('sequential numbering uses the queue index', async () => {
    const pool = new SlowPool();
    const { s } = make({ pools: [pool] });
    s.update({ sequential: true });
    void s.addFiles([file('a.jpg'), file('b.jpg')]);
    await flush();
    // Finish out of order: the second file first.
    pool.pending[1].resolve(mkResult(pool.pending[1].job));
    await flush();
    pool.pending[0].resolve(mkResult(pool.pending[0].job));
    await flush();
    expect(s.results.map((r) => r?.outName)).toEqual(['scaled_a-01.jpg', 'scaled_b-02.jpg']);
  });

  test('cancel stops the run and says how far it got', async () => {
    const pool = new SlowPool();
    const { s } = make({ pools: [pool] });
    void s.addFiles([file('a.jpg'), file('b.jpg')]);
    await flush();
    pool.pending[0].resolve(mkResult(pool.pending[0].job));
    await flush();
    s.cancel();
    expect(pool.terminated).toBe(true);
    expect(s.processing).toBe(false);
    expect(s.notice).toBe('Cancelled. Optimised 1 of 2.');
    pool.pending[1].resolve(mkResult(pool.pending[1].job));
    await flush();
    expect(s.totals.done).toBe(1);
  });

  test('commitOne replaces one result', async () => {
    const { s } = make();
    await s.addFiles([file('a.jpg'), file('b.jpg')]);
    const r = mkResult({ name: 'b.jpg', bytes: new Uint8Array(100), opts: {} }, { newBytes: 10 });
    s.commitOne(1, r);
    expect(s.results[1]?.newBytes).toBe(10);
  });

  test('reset empties the queue', async () => {
    const { s } = make();
    await s.addFiles([file('a.jpg'), file('b.pdf')]);
    s.reset();
    expect(s.queue).toHaveLength(0);
    expect(s.results).toHaveLength(0);
    expect(s.notice).toBe('');
  });

  test('presets: apply, save and delete', () => {
    const { s } = make();
    s.applyPreset({
      id: 'x', name: 'X', blurb: '', savings: '',
      opts: { maxDim: 777, maxBytes: 2 * 1024 * 1024, outputFormat: 'avif', qualityFloor: 70, allowWebp: true },
    });
    expect(s.opts.maxDim).toBe(777);
    expect(s.opts.maxMB).toBe(2);
    expect(s.opts.goal).toBe(null);
    s.savePreset('  ', '');
    expect(s.customPresets).toHaveLength(0);
    s.savePreset('Mine', 'desc');
    expect(s.customPresets[0]).toMatchObject({ name: 'Mine', blurb: 'desc', origin: 'custom' });
    expect(s.customPresets[0].opts.maxDim).toBe(777);
    s.deletePreset(s.customPresets[0].id);
    expect(s.customPresets).toHaveLength(0);
  });

  test('importHandover merges presets and runs the files', async () => {
    const existing: Preset = {
      id: 'custom-1', name: 'Mine', blurb: '', savings: '', origin: 'custom',
      opts: { maxDim: 100, maxBytes: 1000, outputFormat: 'jpeg', qualityFloor: 60, allowWebp: false },
    };
    saveCustomPresets([existing]);
    const pool = new InstantPool();
    const { s } = make({ pools: [pool] });
    await s.importHandover({
      files: [file('a.jpg'), file('b.png')],
      settings: {
        goal: 'email', maxDim: 1600, outputFormat: 'jpeg', prefix: 'mail_',
        maxMB: -5, // invalid: ignored
        qualityFloor: 'high' as unknown as number, // wrong type: ignored
        evil: 'x',
      } as never,
      presets: [
        { ...existing, id: 'custom-2' }, // same name: skipped
        { ...existing, id: 'custom-3', name: 'Theirs' },
      ],
    });
    expect(s.customPresets.map((p) => p.name)).toEqual(['Mine', 'Theirs']);
    expect(loadCustomPresets().map((p) => p.name)).toEqual(['Mine', 'Theirs']);
    expect(s.opts.goal).toBe('email');
    expect(s.opts.prefix).toBe('mail_');
    expect(s.opts.maxMB).toBe(1);
    expect(s.opts.qualityFloor).toBe(60);
    expect((s.opts as any).evil).toBeUndefined();
    expect(pool.jobs).toHaveLength(2);
    expect(pool.jobs[0].opts.prefix).toBe('mail_');
    expect(s.totals.done).toBe(2);
  });

  test('importHandover drops malformed presets', async () => {
    const valid: Preset = {
      id: 'custom-9', name: 'Good', blurb: '', savings: '', origin: 'custom',
      opts: { maxDim: 100, maxBytes: 1000, outputFormat: 'jpeg', qualityFloor: 60, allowWebp: false },
    };
    const { s } = make();
    await s.importHandover({
      files: [],
      settings: {},
      presets: [
        { id: 'custom-a', name: 'No opts', origin: 'custom' },
        { ...valid, id: 'custom-b', name: 'Text size', opts: { ...valid.opts, maxDim: '1200' } },
        { ...valid, id: 'custom-c', name: 'Gif', opts: { ...valid.opts, outputFormat: 'gif' } },
        valid,
      ] as unknown as Preset[],
    });
    expect(s.customPresets.map((p) => p.name)).toEqual(['Good']);
    expect(loadCustomPresets().map((p) => p.name)).toEqual(['Good']);
  });

  test('malformed presets already in storage are dropped on load', () => {
    const valid: Preset = {
      id: 'custom-9', name: 'Good', blurb: '', savings: '', origin: 'custom',
      opts: { maxDim: 100, maxBytes: 1000, outputFormat: 'jpeg', qualityFloor: 60, allowWebp: false },
    };
    storage.setItem('scalir:presets:v1', JSON.stringify([
      { id: 'custom-a', name: 'No opts', origin: 'custom' },
      { ...valid, id: 'custom-b', name: 'Text size', opts: { ...valid.opts, maxDim: '1200' } },
      { ...valid, id: 'custom-c', name: 'Gif', opts: { ...valid.opts, outputFormat: 'gif' } },
      null,
      valid,
      { ...valid, name: 'Same id' }, // a second preset with the same id would break the keyed list
    ]));
    const { s } = make();
    expect(s.customPresets.map((p) => p.name)).toEqual(['Good']);
  });

  test('goal and format changes are tracked', () => {
    const { s, track } = make();
    s.setGoal('email');
    s.setFormat('png');
    expect(track).toHaveBeenCalledWith('goal', { goal: 'email' });
    expect(track).toHaveBeenCalledWith('format', { format: 'png' });
  });

  test('destroy stops the pool and pending re-runs', async () => {
    const pool = new SlowPool();
    const { s, createPool } = make({ pools: [pool] });
    void s.addFiles([file('a.jpg')]);
    await flush();
    s.update({ maxDim: 1000 });
    s.destroy();
    expect(pool.terminated).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(createPool).toHaveBeenCalledTimes(1);
  });

  describe('never bigger without being asked', () => {
    const bigger = (j: PoolJob) => mkResult(j, { origBytes: 491, newBytes: 803, outName: 'x.webp', outType: 'image/webp', outBytes: new Uint8Array(803) });
    const orig = () => new File([jpegOfSize(491)], 'a.jpg');

    test('goal format, bigger result, not resized: original kept', async () => {
      const { s } = make({ pools: [new InstantPool(bigger)] });
      s.update({ prefix: 'p_' });
      await s.addFiles([orig()]);
      const r = s.results[0]!;
      expect(r.kept).toBe(true);
      expect(r.newBytes).toBe(491);
      expect(r.outBytes!.length).toBe(491);
      expect(r.outType).toBe('image/jpeg');
      expect(r.outName).toBe('p_a.jpg');
      expect(r.converted).toBe(false);
      expect(r.action).toBe('kept original');
      expect(s.totals.savedPct).toBe(0);
    });

    test('goal format, bigger result from a HEIC original: converted result stands, marked larger', async () => {
      const { s } = make({ pools: [new InstantPool(bigger)] });
      await s.addFiles([new File([new Uint8Array(491)], 'a.heic')]);
      expect(s.results[0]!.kept).toBeFalsy();
      expect(s.results[0]!.larger).toBe(true);
      expect(s.results[0]!.newBytes).toBe(803);
    });

    test('goal format, bigger result, resized: result kept as is', async () => {
      const { s } = make({ pools: [new InstantPool((j) => ({ ...bigger(j), resized: true }))] });
      await s.addFiles([orig()]);
      expect(s.results[0]!.kept).toBeFalsy();
      expect(s.results[0]!.newBytes).toBe(803);
    });

    test('visitor-picked format, bigger result: stands and marked larger', async () => {
      const { s } = make({ pools: [new InstantPool(bigger)] });
      s.setFormat('avif');
      await s.addFiles([orig()]);
      expect(s.results[0]!.larger).toBe(true);
      expect(s.results[0]!.kept).toBeFalsy();
      expect(s.results[0]!.newBytes).toBe(803);
    });

    test('setGoal resets formatChosen; start.format sets it', () => {
      const { s } = make();
      expect(s.formatChosen).toBe(false);
      s.setFormat('png');
      expect(s.formatChosen).toBe(true);
      s.setGoal('email');
      expect(s.formatChosen).toBe(false);
      // The goal in force, after a format of the visitor's own: back to the goal's format.
      s.setFormat('avif');
      s.setGoal('email');
      expect(s.formatChosen).toBe(false);
      expect(s.opts.outputFormat).toBe('jpeg');
      expect(make({ start: { format: 'png' } }).s.formatChosen).toBe(true);
    });
  });
  describe('file names never re-run', () => {
    test('a name change keeps every finished row and per-image choice, with no new run', async () => {
      const { s, createPool } = make();
      await s.addFiles([file('a.jpg'), file('b.jpg')]);
      const mine = mkResult({ name: 'b.jpg', bytes: new Uint8Array(100), opts: {} }, { newBytes: 7, outName: 'scaled_b.jpg' });
      s.commitOne(1, mine);
      const bytes = s.results.map((r) => r?.outBytes);

      s.update({ prefix: 'web_' });
      s.update({ suffix: '-small' });
      s.update({ rename: '' });
      s.update({ lowercase: true });
      s.update({ slugify: true });
      s.update({ sequential: true });
      vi.advanceTimersByTime(1000);
      await flush();

      expect(createPool).toHaveBeenCalledTimes(1);
      expect(s.processing).toBe(false);
      expect(s.results.map((r) => r?.outName)).toEqual(['web_a-small-01.jpg', 'web_b-small-02.jpg']);
      expect(s.results[1]?.newBytes).toBe(7); // the per-image choice stays
      expect(s.results.map((r) => r?.outBytes)).toEqual(bytes);

      s.update({ rename: 'Holiday Photo', lowercase: false, slugify: false, sequential: false });
      expect(s.results.map((r) => r?.outName)).toEqual(['web_Holiday Photo-small.jpg', 'web_Holiday Photo-small-2.jpg']);
      vi.advanceTimersByTime(1000);
      expect(createPool).toHaveBeenCalledTimes(1);
    });

    test('a name change while a run is going does not restart it', async () => {
      const pool = new SlowPool();
      const { s, createPool } = make({ pools: [pool] });
      void s.addFiles([file('a.jpg')]);
      await flush();
      s.update({ prefix: 'x_' });
      vi.advanceTimersByTime(1000);
      expect(pool.terminated).toBe(false);
      pool.finishAll();
      await flush();
      expect(createPool).toHaveBeenCalledTimes(1);
      expect(s.results[0]?.outName).toBe('x_a.jpg');
    });

    test('the name follows the format each row was saved in', async () => {
      const webp = (j: PoolJob) => mkResult(j, { converted: true, outType: 'image/webp', outName: 'ignored.webp' });
      const { s } = make({ pools: [new InstantPool(webp)] });
      await s.addFiles([file('a.jpg')]);
      expect(s.results[0]?.outName).toBe('scaled_a.webp');
      s.update({ prefix: '' });
      expect(s.results[0]?.outName).toBe('a.webp');
    });

    test('a kept original keeps its own extension', async () => {
      const bigger = (j: PoolJob) => mkResult(j, { origBytes: 100, newBytes: 200, converted: true, outType: 'image/webp', outBytes: new Uint8Array(200) });
      const { s } = make({ pools: [new InstantPool(bigger)] });
      await s.addFiles([new File([pngFx()], 'a.PNG')]);
      expect(s.results[0]?.kept).toBe(true);
      expect(s.results[0]?.outName).toBe('scaled_a.PNG');
      s.update({ lowercase: true });
      expect(s.results[0]?.outName).toBe('scaled_a.png');
    });

    test('typed names never make a path or a hidden file', async () => {
      const { s } = make();
      await s.addFiles([file('a.jpg'), file('.b.jpg')]);
      s.update({ prefix: '../', rename: '', suffix: '/x\\y' });
      expect(s.results.map((r) => r?.outName)).toEqual(['axy.jpg', 'bxy.jpg']);
      s.update({ prefix: '..\\', rename: '.hidden' });
      expect(s.results.map((r) => r?.outName)).toEqual(['hiddenxy.jpg', 'hiddenxy-2.jpg']);
      s.update({ prefix: 'a/b', suffix: '..x' });
      expect(s.results.map((r) => r?.outName)).toEqual(['abhiddenx.jpg', 'abhiddenx-2.jpg']);
    });
  });

  describe('every row gets its own output name', () => {
    const webp = (j: PoolJob) => mkResult(j, { converted: true, outType: 'image/webp', outBytes: new Uint8Array(5) });

    test('the same photo as JPG and PNG under a WebP goal', async () => {
      const { s } = make({ pools: [new InstantPool(webp)] });
      await s.addFiles([file('photo.jpg'), file('photo.png')]);
      expect(s.results.map((r) => r?.outName)).toEqual(['scaled_photo.webp', 'scaled_photo-2.webp']);
    });

    test('names that differ only in case, and a name already ending in -2', async () => {
      const { s } = make({ pools: [new InstantPool(webp)] });
      await s.addFiles([file('Photo.jpg'), file('photo.png'), file('photo-2.jpg'), file('PHOTO.gif')]);
      expect(s.results.map((r) => r?.outName)).toEqual([
        'scaled_Photo.webp', 'scaled_photo-2.webp', 'scaled_photo-2-2.webp', 'scaled_PHOTO-3.webp',
      ]);
    });

    test('a rename for every file numbers them apart', async () => {
      const { s } = make();
      await s.addFiles([file('a.jpg'), file('b.jpg'), file('c.jpg')]);
      s.update({ rename: 'shop', prefix: '' });
      expect(s.results.map((r) => r?.outName)).toEqual(['shop.jpg', 'shop-2.jpg', 'shop-3.jpg']);
    });

    test('rows without a result take no name', async () => {
      const pool = new SlowPool();
      const { s } = make({ pools: [pool] });
      void s.addFiles([file('photo.jpg'), file('photo.png')]);
      await flush();
      pool.pending[1].resolve(mkResult(pool.pending[1].job, { converted: true, outType: 'image/webp' }));
      await flush();
      expect(s.results[0]).toBeUndefined();
      expect(s.results[1]?.outName).toBe('scaled_photo.webp');
    });
  });

  describe('goal or format picked again', () => {
    test('the goal in force causes no re-run and no event', async () => {
      const { s, createPool, track } = make();
      await s.addFiles([file('a.jpg')]);
      track.mockClear();
      s.setGoal('web');
      s.setFormat('webp');
      vi.advanceTimersByTime(1000);
      await flush();
      expect(createPool).toHaveBeenCalledTimes(1);
      expect(track).not.toHaveBeenCalled();
      expect(s.results[0]).toBeDefined();
    });

    test('the format in force causes no re-run; another one does', async () => {
      const { s, createPool } = make();
      await s.addFiles([file('a.jpg')]);
      s.setFormat('png');
      await flush();
      expect(createPool).toHaveBeenCalledTimes(2);
      s.setFormat('png');
      s.setGoal('web'); // a goal after a format of the visitor's own does run again
      await flush();
      expect(createPool).toHaveBeenCalledTimes(3);
      s.setGoal('web');
      await flush();
      expect(createPool).toHaveBeenCalledTimes(3);
    });
  });

  describe('rev: a new one for each result written', () => {
    test('a re-run that keeps the same original gets a new rev; a name change keeps it', async () => {
      const bigger = (j: PoolJob) => mkResult(j, { origBytes: 100, newBytes: 200, converted: true, outType: 'image/webp', outBytes: new Uint8Array(200) });
      const { s } = make({ pools: [new InstantPool(bigger), new InstantPool(bigger)] });
      await s.addFiles([new File([jpegOfSize(300)], 'a.jpg')]);
      const first = s.results[0]!;
      expect(first.kept).toBe(true);
      expect(first.rev).toBeTypeOf('number');

      s.update({ prefix: 'p_' });
      expect(s.results[0]!.rev).toBe(first.rev);

      s.setGoal('tiny');
      await flush();
      const second = s.results[0]!;
      expect(second.kept).toBe(true);
      expect(second.outBytes).toEqual(first.outBytes); // the same original bytes, so they cannot tell the runs apart
      expect(second.rev).not.toBe(first.rev);
    });

    test('resultKey: what a compare view keys on', async () => {
      const bigger = (j: PoolJob) => mkResult(j, { origBytes: 100, newBytes: 200, converted: true, outType: 'image/webp', outBytes: new Uint8Array(200) });
      const { s } = make({ pools: [new InstantPool(bigger), new InstantPool(bigger)] });
      expect(resultKey(undefined)).toBe('none');
      await s.addFiles([new File([jpegOfSize(300)], 'a.jpg')]);
      const opened = s.results[0];
      expect(resultKey(opened)).not.toBe('none');
      s.update({ sequential: true }); // a new row object, the same result
      expect(s.results[0]).not.toBe(opened);
      expect(resultKey(s.results[0])).toBe(resultKey(opened));
      s.setGoal('tiny'); // kept again: the same bytes, a new result
      await flush();
      expect(s.results[0]!.outBytes).toEqual(opened!.outBytes);
      expect(resultKey(s.results[0])).not.toBe(resultKey(opened));
    });

    test('a per-image choice gets a new rev', async () => {
      const { s } = make();
      await s.addFiles([file('a.jpg')]);
      const before = s.results[0]!.rev;
      s.commitOne(0, mkResult({ name: 'a.jpg', bytes: new Uint8Array(100), opts: {} }));
      expect(s.results[0]!.rev).not.toBe(before);
    });
  });

  describe('presets in more than one tab', () => {
    const preset = (id: string, name: string): Preset => ({
      id, name, blurb: '', savings: '', origin: 'custom',
      opts: { maxDim: 100, maxBytes: 1000, outputFormat: 'jpeg', qualityFloor: 60, allowWebp: false },
    });

    test('saving in an older tab keeps the presets a newer tab added', () => {
      const old = make().s;
      const newer = make().s;
      newer.savePreset('From the new tab', '');
      old.savePreset('From the old tab', '');
      expect(loadCustomPresets().map((p) => p.name)).toEqual(['From the new tab', 'From the old tab']);
      expect(old.customPresets.map((p) => p.name)).toEqual(['From the new tab', 'From the old tab']);
    });

    test('deleting in an older tab keeps the presets a newer tab added', () => {
      saveCustomPresets([preset('custom-1', 'One')]);
      const old = make().s;
      saveCustomPresets([preset('custom-1', 'One'), preset('custom-2', 'Two')]); // a newer tab saved Two
      old.deletePreset('custom-1');
      expect(loadCustomPresets().map((p) => p.name)).toEqual(['Two']);
    });

    test('malformed stored presets are dropped in the merge', () => {
      const old = make().s;
      storage.setItem('scalir:presets:v1', JSON.stringify([preset('custom-1', 'One'), { id: 'bad' }]));
      old.savePreset('Mine', '');
      expect(loadCustomPresets().map((p) => p.name)).toEqual(['One', 'Mine']);
    });

    test('a handover merges with what is stored now', async () => {
      const app = make().s;
      saveCustomPresets([preset('custom-1', 'One')]); // another app tab saved One
      await app.importHandover({ files: [], settings: {}, presets: [preset('custom-2', 'Two')] });
      expect(loadCustomPresets().map((p) => p.name)).toEqual(['One', 'Two']);
    });

    test('without persist, nothing is read or written', () => {
      saveCustomPresets([preset('custom-1', 'One')]);
      const getItem = vi.spyOn(storage, 'getItem');
      const setItem = vi.spyOn(storage, 'setItem');
      const { s } = make({ persist: false });
      s.savePreset('Mine', '');
      expect(s.customPresets.map((p) => p.name)).toEqual(['One', 'Mine']);
      expect(setItem).not.toHaveBeenCalled();
      expect(getItem.mock.calls.filter(([k]) => k === 'scalir:presets:v1')).toHaveLength(1); // the load only
    });
  });
});

describe('start settings beyond goal and format', () => {
  beforeEach(() => { (globalThis as { localStorage?: unknown }).localStorage = new MemStorage(); });
  test('full size up to 10 MB as JPG clears the goal', () => {
    const { s } = make({ persist: false, start: { format: 'jpeg', settings: { maxDim: 100000, maxMB: 10 } } });
    expect(s.opts.outputFormat).toBe('jpeg');
    expect(s.opts.maxDim).toBe(100000);
    expect(s.opts.maxMB).toBe(10);
    expect(s.opts.goal).toBeNull();
    expect(describeSettings(s.opts)).toBe('Full size, under 10 MB each, saved as JPG.');
  });
  test('all three settings apply', () => {
    const { s } = make({ persist: false, start: { settings: { maxMB: 0.1, maxDim: 1280, qualityFloor: 50 } } });
    expect(s.opts.maxMB).toBe(0.1);
    expect(s.opts.maxDim).toBe(1280);
    expect(s.opts.qualityFloor).toBe(50);
  });
  test('null and invalid values are ignored', () => {
    const { s } = make({ persist: false, start: { settings: { maxMB: null, maxDim: -1 } } });
    expect(s.opts.maxDim).toBe(1920);
    expect(s.opts.goal).toBe('web');
  });
});

describe('kept originals carry no metadata', () => {
  test('GPS in a kept original is stripped, and the size matches the bytes', async () => {
    const bigger = (j: PoolJob) => mkResult(j, { origBytes: j.bytes.length, newBytes: j.bytes.length + 500, converted: true, outType: 'image/webp', outBytes: new Uint8Array(j.bytes.length + 500) });
    const { s } = make({ pools: [new InstantPool(bigger)] });
    const src = jpegFx({ exif: true, xmp: true });
    await s.addFiles([new File([src], 'gps.jpg')]);
    const r = s.results[0]!;
    expect(r.kept).toBe(true);
    expect(bytesContain(r.outBytes!, GPS_TEXT)).toBe(false);
    expect(r.newBytes).toBe(r.outBytes!.length);
    expect(r.newBytes).toBeLessThan(src.length);
  });
  test('a file that cannot be stripped is not kept', async () => {
    const bigger = (j: PoolJob) => mkResult(j, { origBytes: 491, newBytes: 803, outBytes: new Uint8Array(803), outType: 'image/webp' });
    const { s } = make({ pools: [new InstantPool(bigger)] });
    await s.addFiles([new File([new Uint8Array(491)], 'junk.jpg')]);
    expect(s.results[0]!.kept).toBeFalsy();
  });
});


describe('session: the converted tally', () => {
  const counts = () => {
    const calls: number[] = [];
    return { calls, onConverted: (n: number) => { calls.push(n); } };
  };

  test('a batch adds the original size of what worked, once, when the batch ends', async () => {
    const c = counts();
    const { s } = make({ onConverted: c.onConverted });
    await s.addFiles([file('a.jpg', 1000), file('b.jpg', 2000), file('c.png', 3000)]);
    await flush();
    expect(c.calls).toEqual([6000]); // one update for the batch, not three
  });

  test('re-running with another goal or format adds nothing', async () => {
    const c = counts();
    const { s } = make({ onConverted: c.onConverted });
    await s.addFiles([file('a.jpg', 1000)]);
    await flush();
    s.setGoal('email'); await flush();
    s.setFormat('jpeg'); await flush();
    expect(c.calls).toEqual([1000]);
  });

  test('a per-image quality change adds nothing', async () => {
    const c = counts();
    const { s } = make({ onConverted: c.onConverted });
    await s.addFiles([file('a.jpg', 1000)]);
    await flush();
    s.commitOne(0, mkResult({ name: 'a.jpg', bytes: new Uint8Array(1000), opts: {} } as PoolJob));
    await flush();
    expect(c.calls).toEqual([1000]);
  });

  test('failures and skipped files add nothing; new files add their own', async () => {
    const c = counts();
    const pool = new InstantPool((j) => (j.name.startsWith('bad') ? mkResult(j, { status: 'error' }) : mkResult(j)));
    const { s } = make({ onConverted: c.onConverted, pools: [pool, new InstantPool()] });
    await s.addFiles([file('bad.jpg', 500), file('ok.jpg', 700)]);
    await flush();
    expect(c.calls).toEqual([700]);
    await s.addFiles([file('more.jpg', 40)]);
    await flush();
    expect(c.calls).toEqual([700, 40]);
  });

  test('what finished before a cancel still counts, once', async () => {
    const c = counts();
    const slow = new SlowPool();
    const { s } = make({ onConverted: c.onConverted, pools: [slow] });
    void s.addFiles([file('a.jpg', 1000), file('b.jpg', 2000)]);
    await flush();
    slow.pending[0].resolve(mkResult(slow.pending[0].job)); // a finishes, b does not
    await flush();
    s.cancel();
    expect(c.calls).toEqual([1000]);
  });

  test('a session without a tally still works', async () => {
    const { s } = make();
    await s.addFiles([file('a.jpg', 1000)]);
    await flush();
    expect(s.results[0]?.status).toBe('ok');
  });
});
