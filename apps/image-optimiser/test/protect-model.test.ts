// The Protect and clean helpers that need no browser: names, page coordinates, marks, the check's lines, the report.
import { describe, it, expect } from 'vitest';
import {
  areasOf, buildReport, highlight, ledgerLines, markFromFound, markOf, mm, pointToView, ptFromMm, rectToView, splitWords, summarise,
  suffixed, unturned, viewToPoint, viewToRect, wordLines, wordsOf, type Turn, type UiMark,
} from '../src/tool/protect/model';
import type { VerifyResult } from '../src/pdf/verify';

const verify = (over: Partial<VerifyResult> = {}): VerifyResult => ({
  clean: true, leaks: [], places: [], byWord: { 'Jane Smith': {}, '4417': {} }, words: ['Jane Smith', '4417'],
  pages: 3, objects: 10, streams: 4, uninspectedAttachments: 0, rawFileSearched: true, sha256: 'ab'.repeat(32), ...over,
});

describe('names and words', () => {
  it('adds a suffix before the extension', () => {
    expect(suffixed('report.pdf', 'locked')).toBe('report-locked.pdf');
    expect(suffixed('Report.PDF', 'redacted')).toBe('Report-redacted.pdf');
    expect(suffixed('scan', 'unlocked')).toBe('scan-unlocked.pdf');
  });
  it('splits typed words at commas and new lines', () => {
    expect(splitWords('Jane  Smith, 1234 5678\n  ,Acme')).toEqual(['Jane Smith', '1234 5678', 'Acme']);
    expect(splitWords('  ')).toEqual([]);
  });
  it('sets the matched words in bold, whatever the capitals or spacing', () => {
    expect(highlight('Report for jane   SMITH today', ['Jane Smith'])).toEqual([
      { text: 'Report for ', hit: false }, { text: 'jane   SMITH', hit: true }, { text: ' today', hit: false },
    ]);
    expect(highlight('(none)', ['x.y'])).toEqual([{ text: '(none)', hit: false }]);
  });
});

describe('a page as drawn and a page in points', () => {
  const U = 600, V = 800;
  it.each([0, 90, 180, 270] as Turn[])('turns %s degrees and back', (turn) => {
    for (const [X, Y] of [[0, 0], [U, V], [100, 650], [U, 0]]) {
      const f = pointToView(X, Y, U, V, turn);
      expect(f.x).toBeGreaterThanOrEqual(-1e-9); expect(f.x).toBeLessThanOrEqual(1 + 1e-9);
      const back = viewToPoint(f.x, f.y, U, V, turn);
      expect(back.X).toBeCloseTo(X); expect(back.Y).toBeCloseTo(Y);
    }
  });
  it('puts the bottom left of an upright page at the bottom left of the picture, and of a quarter turn at the top left', () => {
    expect(pointToView(0, 0, U, V, 0)).toEqual({ x: 0, y: 1 });
    expect(pointToView(0, 0, U, V, 90)).toEqual({ x: 0, y: 0 });
    expect(pointToView(0, 0, U, V, 180)).toEqual({ x: 1, y: 0 });
    expect(pointToView(0, 0, U, V, 270)).toEqual({ x: 1, y: 1 });
  });
  it('maps a rect to a box and back', () => {
    for (const turn of [0, 90, 180, 270] as Turn[]) {
      const r: [number, number, number, number] = [60, 700, 360, 740];
      const box = rectToView(r, U, V, turn);
      expect(box.width).toBeGreaterThan(0); expect(box.height).toBeGreaterThan(0);
      const back = viewToRect(box, U, V, turn);
      back.forEach((n, i) => expect(n).toBeCloseTo(r[i]));
    }
  });
  it('finds the unturned size from the size as shown', () => {
    expect(unturned(600, 800, 0)).toEqual({ u: 600, v: 800 });
    expect(unturned(800, 600, 90)).toEqual({ u: 600, v: 800 });
  });
  it('converts points and millimetres', () => {
    expect(mm(72)).toBe(25);
    expect(ptFromMm(25.4)).toBeCloseTo(72);
  });
});

describe('marks', () => {
  const word = (id: string, w: string, page = 0): UiMark => ({ id, kind: 'word', page, rects: [[0, 0, 10, 10], [0, 12, 10, 22]], word: w, text: w });
  const area = (id: string, page = 1): UiMark => ({ id, kind: 'area', page, rects: [[0, 0, 50, 20]] });

  it('lists each word once, and every box as an area to check', () => {
    const marks = [word('a', 'Jane Smith'), word('b', 'jane smith', 2), word('c', '4417'), area('d')];
    expect(wordsOf(marks)).toEqual(['Jane Smith', '4417']);
    expect(areasOf(marks)).toHaveLength(7);
    expect(markOf(marks[3])).toEqual({ page: 1, rects: [[0, 0, 50, 20]] });
  });
  it('says what will be removed in words', () => {
    expect(summarise([word('a', 'x'), word('b', 'x', 2), area('c')])).toBe('2 words and 1 area on 3 pages');
    expect(summarise([area('c')])).toBe('1 area on 1 page');
  });
  it('makes a mark from a found word', () => {
    const m = markFromFound({ id: '0:5:0', word: 'Jane', page: 0, rects: [[1, 2, 3, 4]], before: '', match: 'jane', after: '' });
    expect(m).toMatchObject({ kind: 'word', page: 0, word: 'Jane', text: 'jane' });
  });
});

describe('the check as the person reads it', () => {
  const leak = { word: 'Jane Smith', place: 'title' as const, where: 'Title', found: 'Report for Jane Smith' };
  it('counts what was found in each kind of place', () => {
    const v = verify({ clean: false, leaks: [leak, { ...leak, place: 'properties' }, { ...leak, place: 'page-text', where: 'Page 2' }] });
    const lines = ledgerLines(v);
    expect(lines.find((l) => l.id === 'title')).toMatchObject({ looked: 2, found: 2 });
    expect(lines.find((l) => l.id === 'text')!.found).toBe(1);
    expect(lines.find((l) => l.id === 'forms')!.found).toBe(0);
  });
  it('lists each word with its count in each place', () => {
    const v = verify({ clean: false, leaks: [leak], byWord: { 'Jane Smith': { title: 1 }, '4417': {} } });
    const w = wordLines(v);
    expect(w[0].word).toBe('Jane Smith');
    expect(w[0].counts[1]).toBe(1);
    expect(w[1].counts.every((n) => n === 0)).toBe(true);
  });
});

describe('the report', () => {
  const input = (v: VerifyResult) => ({
    fileName: 'report.pdf', outName: 'report-redacted.pdf', bytes: 123456, sha256: 'cd'.repeat(32),
    checkedAt: new Date(Date.UTC(2026, 11, 22, 15, 4)), verify: v, method: 'marks' as const,
    areas: [{ page: 0, rect: [0, 0, 1, 1] as [number, number, number, number], textChars: 0, darkShare: 1, ok: true }],
  });
  it('carries the date, names, size and SHA-256, and a table, and none of the words', () => {
    const text = buildReport(input(verify()));
    expect(text).toContain('2026-12-22 15:04 UTC');
    expect(text).toContain('report-redacted.pdf');
    expect(text).toContain('123456 bytes');
    expect(text).toContain('cd'.repeat(32));
    expect(text).toContain('Checked: nothing left');
    expect(text).toMatch(/Page text\s+2\s+0/);
    expect(text).not.toContain('Jane');
    expect(text).not.toContain('4417');
  });
  it('does not say nothing is left when something was found', () => {
    const text = buildReport(input(verify({ clean: false, leaks: [{ word: 'Jane Smith', place: 'title', where: 'Title', found: 'Jane Smith' }] })));
    expect(text).toContain('Not clean');
    expect(text).not.toContain('nothing left');
    expect(text).not.toContain('Jane');
  });
});
