// The Protect and clean harness is for the dev server and the browser tests only. No build config
// names it, and its entry refuses to run outside dev. (The check of a real production build is
// `grep -r protect-harness dist-app`, which is empty.)
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';

const APP = resolve(__dirname, '..');
const read = (p: string) => readFileSync(join(APP, p), 'utf8');

describe('the dev-only harness', () => {
  it('is in no build config, and no source outside the harness imports it', () => {
    for (const f of ['vite.config.ts', 'vite.config.app.ts', 'vite.config.embed.ts', 'package.json']) expect(read(f), f).not.toMatch(/harness/i);
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
    for (const file of walk(join(APP, 'src')).filter((f) => /\.(ts|svelte)$/.test(f))) {
      if (/protect[\\/](Harness\.svelte|harness\.ts)$/.test(file)) continue;
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/Harness\.svelte|protect\/harness|protect-harness/);
    }
  });
  it('refuses to start in a production build', () => {
    expect(read('src/tool/protect/harness.ts')).toMatch(/if \(!import\.meta\.env\.DEV\) throw/);
  });
});
