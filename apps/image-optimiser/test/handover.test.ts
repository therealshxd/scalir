import { expect, test } from 'vitest';
import { isAllowedOrigin, isHandoverMessage, isReadyMessage, mergePresets } from '../src/tool/handover';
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
