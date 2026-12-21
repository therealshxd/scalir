// Figures and words for the results ledger. Sizes use the engine's units (1 MB = 1024 * 1024
// bytes, the same MB as the "Keep each file under N MB" setting).
import type { RowResult } from '../session.svelte';
import { QUALITY_LADDER } from '../../core/rules';
import { qualityLevelOf } from '../../core/goals';

const KB = 1024;
const MB = 1024 * 1024;

/** A file size: "418 KB" under 1 MB, "1.77 MB" from 1 MB. */
export function fmtBytes(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0 KB';
  if (n < MB) return `${Math.max(1, Math.round(n / KB))} KB`;
  return `${(n / MB).toFixed(2)} MB`;
}

/** A total: always in MB with two decimals, so the before and after figures line up. */
export function fmtTotal(n: number): string {
  return `${(Math.max(0, n) / MB).toFixed(2)} MB`;
}

/** Dimensions, "1920 × 1280", with no-break spaces so a line never ends inside them. */
export function fmtDims(d: [number, number]): string {
  return `${d[0]}\u00a0×\u00a0${d[1]}`;
}

/** Percentage change from before to after: positive is smaller, negative is larger. */
export function savedPct(before: number, after: number): number {
  if (before <= 0) return 0;
  return Math.round((1 - after / before) * 100);
}

export type RowState = 'waiting' | 'working' | 'ok' | 'kept' | 'larger' | 'same' | 'error';

export function rowState(r: RowResult | undefined, processing: boolean): RowState {
  if (!r) return processing ? 'working' : 'waiting';
  if (r.status !== 'ok') return 'error';
  if (r.kept) return 'kept';
  // A resized result can still come out bigger (a forced PNG, say); the session only flags
  // unresized ones, so the sizes decide here.
  if (r.larger || r.newBytes > r.origBytes) return 'larger';
  if (r.newBytes === r.origBytes) return 'same';
  return 'ok';
}

/** The one-line verdict for a row: its badge text. */
export function verdict(r: RowResult | undefined, processing: boolean): string {
  const s = rowState(r, processing);
  switch (s) {
    case 'waiting': return 'Waiting';
    case 'working': return 'Working';
    case 'kept': return 'Already small, kept as is';
    case 'same': return 'Same size';
    case 'error': {
      const why = (r as { refusal?: string } | undefined)?.refusal;
      if (why === 'password' || why === 'wrong-password') return 'Needs its password';
      if (why === 'locked') return 'Locked by its author';
      if (why === 'signed') return 'Signed, left as is';
      return r?.status === 'skipped' ? 'Not supported' : 'Could not read';
    }
    case 'larger': return `${Math.abs(savedPct(r!.origBytes, r!.newBytes))}% larger`;
    default: return `${savedPct(r!.origBytes, r!.newBytes)}% smaller`;
  }
}

/** What went wrong with a file and what to do about it. */
export function failReason(name: string, r: RowResult): string {
  const ext = name.toLowerCase().split('.').pop() ?? '';
  if (r.status === 'skipped') return 'This file type is not supported. Save it as JPG or PNG and add it again.';
  if (ext === 'heic' || ext === 'heif') return 'Could not read this HEIC. Try exporting it as JPG.';
  return 'Could not read this image. Try saving it again as JPG or PNG.';
}

export interface Running { before: number; after: number; pct: number; done: number; count: number; failed: number }

/** The running total: every file still working counts at its original size, so the after figure
 *  only ever comes down as files land. Files that failed are left out of both sides. */
export function runningTotal(
  queue: readonly { size: number }[],
  results: readonly (RowResult | undefined)[],
): Running {
  let before = 0, after = 0, done = 0, failed = 0;
  queue.forEach((item, i) => {
    const r = results[i];
    if (r) done++;
    if (r && r.status !== 'ok') { failed++; return; }
    before += item.size;
    after += r ? r.newBytes : item.size;
  });
  return { before, after, pct: savedPct(before, after), done, count: queue.length, failed };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The status line above the total. */
export function statusLine(t: Running, processing: boolean, noun = { one: 'image', many: 'images' }): string {
  if (processing) {
    return `Working on ${Math.min(t.done + 1, t.count)} of ${t.count}, on your device`;
  }
  const ok = t.done - t.failed;
  let s = `${plural(ok, noun.one, noun.many)} done`;
  if (ok > 0) s += t.pct >= 0 ? `, ${t.pct}% smaller in total` : `, ${Math.abs(t.pct)}% larger in total`;
  if (t.failed) s += `, ${plural(t.failed, 'file', 'files')} could not be read`;
  if (t.done < t.count) s += `, ${t.count - t.done} not started`;
  return s;
}

const LEVEL_LABEL = { good: 'Good', better: 'Better', best: 'Best' } as const;

const level = (q: number) => `${LEVEL_LABEL[qualityLevelOf(q)]} (${q})`;

/**
 * The quality fact for one finished result, saying only what is known. The engine reports the
 * exact quality for a per-image re-encode ("quality 72" in its action) and always encodes at the
 * top of its ladder when no size search was needed. A size search reports no quality, so that
 * fact says the lowest quality the search was allowed to go to, under its own term.
 */
export function qualityUsed(r: RowResult, floor: number): { term: string; value: string } {
  const used = (value: string) => ({ term: 'Quality used', value });
  const set = /quality (\d+)/.exec(r.action);
  if (set) return used(`${set[1]}, set by you`);
  if (r.outType === 'image/png') return used('Lossless (PNG)');
  if (r.kept || r.copied) return used('Original, not re-encoded');
  if (!r.compressed) return used(level(QUALITY_LADDER[0]));
  return { term: 'Lowest quality allowed', value: level(floor) };
}
