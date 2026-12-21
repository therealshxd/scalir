import { describe, it, expect, beforeEach } from 'vitest';
import { readConverted, addConverted, fmtConverted, signupLink } from '../src/lib/converted';

class MemStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  get length() { return this.m.size; }
}
const MB = 1024 * 1024;
const GB = 1024 * MB;

beforeEach(() => { (globalThis as any).localStorage = new MemStorage(); });

describe('converted tally: storage', () => {
  it('starts at zero and adds', async () => {
    expect(readConverted()).toBe(0);
    expect(await addConverted(3 * MB)).toBe(3 * MB);
    expect(await addConverted(2 * MB)).toBe(5 * MB);
    expect(readConverted()).toBe(5 * MB);
  });

  it('keeps its own versioned key and nothing else', async () => {
    await addConverted(10);
    expect(JSON.parse(localStorage.getItem('scalir:converted:v1')!)).toEqual({ v: 1, bytes: 10 });
    expect((localStorage as unknown as MemStorage).length).toBe(1);
  });

  it('two tabs adding at once lose nothing (each adds to what is stored at that moment)', async () => {
    await Promise.all([addConverted(100), addConverted(200), addConverted(300)]);
    expect(readConverted()).toBe(600);
  });

  it('ignores zero, negative and non-numbers, and unreadable stored data', async () => {
    await addConverted(0); await addConverted(-5); await addConverted(NaN);
    expect(readConverted()).toBe(0);
    localStorage.setItem('scalir:converted:v1', '{not json');
    expect(readConverted()).toBe(0);
    localStorage.setItem('scalir:converted:v1', JSON.stringify({ bytes: 'lots' }));
    expect(readConverted()).toBe(0);
    localStorage.setItem('scalir:converted:v1', JSON.stringify({ bytes: -1 }));
    expect(readConverted()).toBe(0);
  });

  it('degrades to nothing when storage is unavailable or full', async () => {
    delete (globalThis as any).localStorage;
    expect(readConverted()).toBe(0);
    await expect(addConverted(5)).resolves.toBeTypeOf('number');
    (globalThis as any).localStorage = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    await expect(addConverted(5)).resolves.toBeTypeOf('number');
  });
});

describe('converted tally: friendly units', () => {
  it('shows nothing for none, MB first, then GB', () => {
    expect(fmtConverted(0)).toBe('');
    expect(fmtConverted(NaN)).toBe('');
    expect(fmtConverted(10 * 1024)).toBe('0.1 MB');
    expect(fmtConverted(3.7 * MB)).toBe('3.7 MB');
    expect(fmtConverted(412.4 * MB)).toBe('412 MB');
    expect(fmtConverted(1.25 * GB)).toBe('1.25 GB');
    expect(fmtConverted(48.26 * GB)).toBe('48.3 GB');
    expect(fmtConverted(512 * GB)).toBe('512 GB');
  });
});

describe('sign-up link (both states)', () => {
  it('is hidden unless the build has an address', () => {
    expect(signupLink(undefined, false)).toBeNull();
    expect(signupLink('', false)).toBeNull();
    expect(signupLink('   ', false)).toBeNull();
  });
  it('is shown with an http(s) address', () => {
    expect(signupLink('https://scalir.org/signup', false)).toBe('https://scalir.org/signup');
    expect(signupLink(' https://scalir.org/signup ', false)).toBe('https://scalir.org/signup');
  });
  it('never shows in the desktop app, whatever the build says', () => {
    expect(signupLink('https://scalir.org/signup', true)).toBeNull();
  });
  it('refuses anything that is not a web address', () => {
    expect(signupLink('javascript:alert(1)', false)).toBeNull();
    expect(signupLink('not a url', false)).toBeNull();
  });
});
