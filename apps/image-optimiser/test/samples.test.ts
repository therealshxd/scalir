import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { SAMPLES, loadSamples } from '../src/tool/samples';

const root = resolve(__dirname, '..');
const licences = () => readFileSync(resolve(root, 'samples/LICENCES.md'), 'utf8');

describe('samples', () => {
  it('lists four samples', () => {
    expect(SAMPLES).toHaveLength(4);
  });

  // public/ is the old landing build's: anything there ships with it (and its service worker).
  it('are kept out of public/, so the old landing build never ships them', () => {
    expect(existsSync(resolve(root, 'public/samples'))).toBe(false);
  });

  it.each(SAMPLES.map((s) => [s.file]))('%s exists, is under 2 MB and is licensed', (file) => {
    const p = resolve(root, 'samples', file);
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeLessThan(2 * 1024 * 1024);
    expect(licences()).toContain('`' + file + '`');
  });

  it('portrait.heic is a real HEIC (ISO-BMFF ftyp box with a heic-family brand)', () => {
    const b = readFileSync(resolve(root, 'samples/portrait.heic'));
    expect(b.subarray(4, 8).toString('latin1')).toBe('ftyp');
    expect(['heic', 'heix', 'mif1']).toContain(b.subarray(8, 12).toString('latin1'));
  });

  it('loadSamples fetches each file and returns named Files', async () => {
    const urls: string[] = [];
    const fakeFetch = (async (url: string) => {
      urls.push(url);
      return new Response(new Uint8Array([1, 2, 3]));
    }) as unknown as typeof fetch;
    const files = await loadSamples('/x/', fakeFetch);
    expect(urls).toEqual(SAMPLES.map((s) => `/x/samples/${s.file}`));
    expect(files.map((f) => f.name)).toEqual(SAMPLES.map((s) => s.name));
    expect(files.every((f) => f instanceof File && f.size === 3)).toBe(true);
    const type = (n: string) => files.find((f) => f.name === n)!.type;
    expect(type('product-cutout.png')).toBe('image/png');
    expect(type('konigssee.jpg')).toBe('image/jpeg');
    expect(type('portrait.heic')).toBe('image/heic');
  });

  it('loadSamples throws a clear error when a file cannot be fetched', async () => {
    const bad = (async () => new Response('no', { status: 404 })) as unknown as typeof fetch;
    await expect(loadSamples('/x/', bad)).rejects.toThrow(/sample/i);
  });
});
