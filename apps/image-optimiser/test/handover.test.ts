import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { isAllowedOrigin, isHandoverMessage, isReadyMessage, mergePresets, receiveFromOpener } from '../src/tool/handover';
import type { Preset } from '../src/core/presets';

test('origins match exactly', () => {
  const allowed = ['https://scalir.org'];
  expect(isAllowedOrigin('https://scalir.org', allowed)).toBe(true);
  expect(isAllowedOrigin('https://scalir.org.evil.com', allowed)).toBe(false);
  expect(isAllowedOrigin('http://scalir.org', allowed)).toBe(false);
});
test('message guards', () => {
  const f = new File([new Uint8Array([1])], 'a.jpg');
  expect(isHandoverMessage({ type: 'scalir:handover', v: 1, files: [f], settings: {}, presets: [] })).toBe(true);
  expect(isHandoverMessage({ type: 'scalir:handover', v: 1, files: ['a.jpg'], settings: {}, presets: [] })).toBe(false);
  expect(isHandoverMessage({ type: 'scalir:handover', v: 2, files: [], settings: {}, presets: [] })).toBe(false);
});
test('mergePresets adds only new custom presets by name', () => {
  const mine = [{ id: 'c1', name: 'Shop', origin: 'custom' }] as Preset[];
  const theirs = [{ id: 'x', name: ' shop ', origin: 'custom' }, { id: 'y', name: 'Blog', origin: 'custom' }, { id: 'web', name: 'Web', origin: 'builtin' }] as Preset[];
  expect(mergePresets(mine, theirs).map((p) => p.id)).toEqual(['c1', 'y']);
});
test('guards reject malformed settings and presets', () => {
  const base = { type: 'scalir:handover', v: 1, files: [], settings: {}, presets: [] };
  expect(isHandoverMessage({ ...base, settings: [] })).toBe(false);
  expect(isHandoverMessage({ ...base, presets: [1] })).toBe(false);
  expect(isHandoverMessage({ ...base, presets: [{ id: 'a' }] })).toBe(false);
  expect(isHandoverMessage({ ...base, presets: [{ name: 'A' }] })).toBe(true);
});
test('isReadyMessage', () => {
  expect(isReadyMessage({ type: 'scalir:ready', v: 1 })).toBe(true);
  expect(isReadyMessage({ type: 'scalir:ready', v: 2 })).toBe(false);
  expect(isReadyMessage(null)).toBe(false);
});
test('mergePresets skips nameless items and duplicate ids', () => {
  const mine = [{ id: 'c1', name: 'Shop', origin: 'custom' }] as Preset[];
  const theirs = [{ id: 'c1', name: 'Other', origin: 'custom' }, { id: 'n', origin: 'custom' }, { id: 'z', name: 'Zed', origin: 'custom' }] as unknown as Preset[];
  expect(mergePresets(mine, theirs).map((p) => p.id)).toEqual(['c1', 'z']);
});

// The full app's side of the handover (main-app.ts): a stand-in window with an opener.
describe('receiveFromOpener', () => {
  const SITE = 'https://scalir.org';
  const handover = { type: 'scalir:handover', v: 1, files: [], settings: {}, presets: [] };

  function fakeWindow() {
    const posted: unknown[] = [];
    const opener = { postMessage: (m: unknown) => posted.push(m) } as unknown as Window;
    const listeners = new Set<(e: MessageEvent) => void>();
    const win = {
      opener: opener as Window | null,
      addEventListener: (_t: string, f: (e: MessageEvent) => void) => listeners.add(f),
      removeEventListener: (_t: string, f: (e: MessageEvent) => void) => listeners.delete(f),
    };
    const send = (data: unknown, origin = SITE, source: unknown = opener) => {
      for (const f of [...listeners]) f({ data, origin, source } as MessageEvent);
    };
    return { win, opener, posted, listeners, send };
  }

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  test('no handover in the address: the opener is let go at once', () => {
    const w = fakeWindow();
    receiveFromOpener({ win: w.win, from: undefined, allowed: [SITE], onData: () => {} });
    expect(w.win.opener).toBeNull();
    expect(w.listeners.size).toBe(0);
    expect(w.posted).toEqual([]);
  });

  test('a from outside the list: the opener is let go at once, and hears nothing', () => {
    const w = fakeWindow();
    receiveFromOpener({ win: w.win, from: 'https://evil.example', allowed: [SITE], onData: () => {} });
    expect(w.win.opener).toBeNull();
    expect(w.listeners.size).toBe(0);
    expect(w.posted).toEqual([]);
  });

  test('an allowed from: ready is sent, one message is taken, then the opener is let go', () => {
    const w = fakeWindow();
    const got: unknown[] = [];
    receiveFromOpener({ win: w.win, from: SITE, allowed: [SITE], onData: (m) => got.push(m) });
    expect(w.posted).toEqual([{ type: 'scalir:ready', v: 1 }]);
    w.send(handover, 'https://evil.example'); // wrong origin: ignored
    expect(got).toEqual([]);
    expect(w.win.opener).toBe(w.opener);
    w.send(handover);
    expect(got).toEqual([handover]);
    expect(w.win.opener).toBeNull();
    expect(w.listeners.size).toBe(0);
    vi.advanceTimersByTime(20_000); // the timeout was cleared: nothing more happens
    expect(got).toHaveLength(1);
  });

  test('no message within 15 s: stops listening and lets the opener go', () => {
    const w = fakeWindow();
    const got: unknown[] = [];
    receiveFromOpener({ win: w.win, from: SITE, allowed: [SITE], onData: (m) => got.push(m) });
    vi.advanceTimersByTime(14_999);
    expect(w.win.opener).toBe(w.opener);
    expect(w.listeners.size).toBe(1);
    vi.advanceTimersByTime(1);
    expect(w.win.opener).toBeNull();
    expect(w.listeners.size).toBe(0);
    w.send(handover); // too late
    expect(got).toEqual([]);
  });
});
