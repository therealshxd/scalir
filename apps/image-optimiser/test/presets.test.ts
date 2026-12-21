import { expect, test } from 'vitest';
import { isValidPreset, presetEventValue } from '../src/tool/presets';

const good = {
  id: 'custom-1', name: 'Shop', blurb: '', savings: '', origin: 'custom',
  opts: { maxDim: 1200, maxBytes: 400_000, outputFormat: 'webp', qualityFloor: 70, allowWebp: true },
};

test('a well-formed preset passes', () => {
  expect(isValidPreset(good)).toBe(true);
  // blurb and savings are only shown when present; old builds may leave them out.
  const { blurb: _b, savings: _s, ...bare } = good;
  expect(isValidPreset(bare)).toBe(true);
});

test('malformed presets are rejected', () => {
  const { opts: _o, ...noOpts } = good;
  const bad: unknown[] = [
    null, 'Shop', [], {},
    noOpts,
    { ...good, opts: null },
    { ...good, opts: [] },
    { ...good, id: 7 },
    { ...good, name: 5 },
    { ...good, name: '   ' },
    { ...good, opts: { ...good.opts, maxDim: '1200' } },
    { ...good, opts: { ...good.opts, maxDim: Number.NaN } },
    { ...good, opts: { ...good.opts, maxDim: 0 } },
    { ...good, opts: { ...good.opts, maxBytes: Infinity } },
    { ...good, opts: { ...good.opts, maxBytes: 0 } },
    { ...good, opts: { ...good.opts, outputFormat: 'gif' } },
    { ...good, opts: { ...good.opts, outputFormat: undefined } },
    { ...good, opts: { ...good.opts, qualityFloor: '70' } },
    { ...good, opts: { ...good.opts, qualityFloor: 0 } },
    { ...good, opts: { ...good.opts, qualityFloor: 101 } },
    { ...good, opts: { ...good.opts, allowWebp: 'yes' } },
  ];
  for (const p of bad) expect(isValidPreset(p), JSON.stringify(p)).toBe(false);
});

test('analytics: a saved preset is sent as custom, never by its name', () => {
    expect(presetEventValue({ name: 'My client Jane Doe', origin: 'custom' })).toBe('custom');
    expect(presetEventValue({ name: 'Email', origin: 'builtin' })).toBe('Email');
    expect(presetEventValue({ name: 'Email' })).toBe('Email');
  });
