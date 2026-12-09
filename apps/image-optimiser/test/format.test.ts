// The embed's ledger words and figures (src/tool/ui/format.ts).
import { describe, it, expect } from 'vitest';
import {
  fmtBytes, fmtTotal, rowState, verdict, runningTotal, statusLine, failReason, qualityUsed,
} from '../src/tool/ui/format';
import type { RowResult } from '../src/tool/session.svelte';

const MB = 1024 * 1024;

function row(origBytes: number, newBytes: number, extra: Partial<RowResult> = {}): RowResult {
  return {
    name: 'a.jpg', outName: 'scaled_a.webp', status: 'ok', action: '', resized: true,
    compressed: true, converted: true, origDims: [3000, 2000], newDims: [1000, 667],
    origBytes, newBytes, outType: 'image/webp', message: '', ...extra,
  };
}

describe('figures', () => {
  it('shows KB under 1 MB and MB with two decimals from 1 MB', () => {
    expect(fmtBytes(418 * 1024)).toBe('418 KB');
    expect(fmtBytes(1.77 * MB)).toBe('1.77 MB');
    expect(fmtBytes(200)).toBe('1 KB');
  });
  it('shows totals in MB so the two sides line up', () => {
    expect(fmtTotal(0.85 * MB)).toBe('0.85 MB');
    expect(fmtTotal(3.24 * MB)).toBe('3.24 MB');
  });
});

describe('row verdicts', () => {
  it('says how much smaller a file got', () => {
    expect(verdict(row(1000, 230), false)).toBe('77% smaller');
  });
  it('says a kept original is already small', () => {
    expect(verdict(row(1000, 1000, { kept: true, resized: false }), false)).toBe('Already small, kept as is');
  });
  it('says how much larger a file got, flagged or not', () => {
    expect(verdict(row(1000, 1500, { larger: true, resized: false }), false)).toBe('50% larger');
    expect(rowState(row(1000, 1500), false)).toBe('larger'); // resized, so not flagged by the session
  });
  it('waits, works and fails', () => {
    expect(verdict(undefined, false)).toBe('Waiting');
    expect(verdict(undefined, true)).toBe('Working');
    expect(rowState(row(1000, 0, { status: 'error' }), false)).toBe('error');
    expect(failReason('IMG_1.HEIC', row(1, 0, { status: 'error' }))).toMatch(/HEIC/);
  });
});

describe('running total', () => {
  const queue = [{ size: 1000 }, { size: 2000 }, { size: 500 }];
  it('counts files still working at their original size, so the after figure only comes down', () => {
    const t = runningTotal(queue, [row(1000, 200), undefined, undefined]);
    expect(t).toMatchObject({ before: 3500, after: 2700, done: 1, count: 3 });
    expect(statusLine(t, true)).toBe('Working on 2 of 3, on your device');
  });
  it('leaves failed files out and says so', () => {
    const t = runningTotal(queue, [row(1000, 200), row(2000, 1000), row(500, 0, { status: 'error' })]);
    expect(t).toMatchObject({ before: 3000, after: 1200, pct: 60, failed: 1 });
    expect(statusLine(t, false)).toBe('2 images done, 60% smaller in total, 1 file could not be read');
  });
  it('reads in the singular for one image', () => {
    const t = runningTotal([{ size: 1000 }], [row(1000, 260)]);
    expect(statusLine(t, false)).toBe('1 image done, 74% smaller in total');
  });
});

describe('quality used (the full app compare facts)', () => {
  it('says the quality a visitor set for one image', () => {
    expect(qualityUsed(row(MB, 300 * 1024, { action: 'resized 3000×2000→1000×667, quality 72 · 300KB' }), 60)).toBe('72, set by you');
  });
  it('says PNG has no quality', () => {
    expect(qualityUsed(row(MB, 300 * 1024, { outType: 'image/png' }), 60)).toBe('Lossless (PNG)');
  });
  it('says a kept or copied original was not re-encoded', () => {
    expect(qualityUsed(row(MB, MB, { kept: true, action: 'kept original' }), 60)).toBe('Original, not re-encoded');
    expect(qualityUsed(row(MB, MB, { copied: true, compressed: false, converted: false }), 60)).toBe('Original, not re-encoded');
  });
  it('gives the top quality when no size search was needed', () => {
    expect(qualityUsed(row(MB, 300 * 1024, { compressed: false }), 60)).toBe('95, Best');
  });
  it('gives the floor it never went below after a size search', () => {
    expect(qualityUsed(row(MB, 300 * 1024), 60)).toBe('60 or more, Good');
    expect(qualityUsed(row(MB, 300 * 1024), 75)).toBe('75 or more, Better');
  });
});
