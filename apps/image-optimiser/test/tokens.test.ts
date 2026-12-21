// Design tokens (Task 6): the token file, the contrast table in DESIGN.md and the generated CSS.
// Contrast is computed from design/tokens.json, so a palette change that breaks a pair fails here.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const APP = resolve(__dirname, '..');
const ROOT = resolve(APP, '../..');
const TOKENS_PATH = resolve(ROOT, 'design/tokens.json');
const DESIGN_PATH = resolve(ROOT, 'DESIGN.md');
const CSS_PATH = resolve(APP, 'src/tool/ui/tokens.css');
const SITE_CSS_PATH = resolve(ROOT, 'design/scalir-tokens.css');

type Json = Record<string, unknown>;
interface Token { $type: string; $value: unknown }
const TIERS = ['primitive', 'semantic', 'semantic-light', 'component'] as const;

const tokens = JSON.parse(readFileSync(TOKENS_PATH, 'utf8')) as Json;

function isToken(n: unknown): n is Token {
  return typeof n === 'object' && n !== null && '$value' in n;
}

/** Every leaf token under a node, as [dot path, token]. */
function leaves(node: unknown, prefix: string[] = []): [string[], Token][] {
  if (isToken(node)) return [[prefix, node]];
  if (typeof node !== 'object' || node === null) return [];
  return Object.entries(node)
    .filter(([k]) => !k.startsWith('$'))
    .flatMap(([k, v]) => leaves(v, [...prefix, k]));
}

function lookup(path: string): Token | undefined {
  let n: unknown = tokens;
  for (const part of path.split('.')) {
    if (typeof n !== 'object' || n === null || !(part in n)) return undefined;
    n = (n as Json)[part];
  }
  return isToken(n) ? n : undefined;
}

const REF = /^\{([^}]+)\}$/;

/** Follow references until a literal value. */
function resolveValue(t: Token, seen: string[] = []): unknown {
  const v = t.$value;
  if (typeof v === 'string' && REF.test(v)) {
    const path = v.match(REF)![1];
    if (seen.includes(path)) throw new Error(`circular reference ${path}`);
    const target = lookup(path);
    if (!target) throw new Error(`unresolved reference ${v}`);
    return resolveValue(target, [...seen, path]);
  }
  return v;
}

/** A tier-less name from the contrast table, found in the semantic tier, else the component tier. */
function byRole(name: string): Token {
  const s = lookup(`semantic.${name}`);
  const c = lookup(`component.${name}`);
  if (s && c) throw new Error(`${name} is ambiguous: both semantic and component`);
  const t = s ?? c;
  if (!t) throw new Error(`${name} is not a semantic or component token`);
  return t;
}

function rgbOf(name: string): [number, number, number] {
  const t = byRole(name);
  expect(t.$type, `${name} must be a colour`).toBe('color');
  const v = resolveValue(t) as { components: number[]; alpha?: number };
  expect(v.alpha ?? 1, `${name} must be opaque to be checked for contrast`).toBe(1);
  return [v.components[0], v.components[1], v.components[2]];
}

function luminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(rgbOf(a)), luminance(rgbOf(b))];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const MINIMUM: Record<string, number> = { text: 4.5, 'large text': 3, boundary: 3 };

interface Pair { fg: string; bg: string; kind: string }

/** Rows of the table between the contrast-pairs markers in DESIGN.md. */
function contrastPairs(): Pair[] {
  const md = readFileSync(DESIGN_PATH, 'utf8');
  const m = md.match(/^<!-- contrast-pairs:start -->$([\s\S]*?)^<!-- contrast-pairs:end -->$/m);
  if (!m) throw new Error('DESIGN.md has no contrast-pairs table');
  return m[1]
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|') && !/^\|\s*-/.test(l) && !/^\|\s*Foreground/i.test(l))
    .map((l) => {
      const cells = l.split('|').slice(1, -1).map((c) => c.trim());
      const tok = (c: string) => c.replace(/`/g, '');
      return { fg: tok(cells[0]), bg: tok(cells[1]), kind: cells[2].toLowerCase() };
    });
}

function cssBlocks(css: string) {
  const rm = css.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{([\s\S]*)\}\s*$/);
  const main = rm ? css.slice(0, rm.index) : css;
  const decls = (s: string) =>
    new Map([...s.matchAll(/(--sc-[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((x) => [x[1], x[2].trim()]));
  return { main: decls(main), reduced: decls(rm ? rm[1] : '') };
}

describe('design/tokens.json', () => {
  it('has the three tiers, and every token has a $type and a $value', () => {
    for (const tier of ['primitive', 'semantic', 'component']) expect(tokens[tier], tier).toBeTypeOf('object');
    const all = leaves(tokens);
    expect(all.length).toBeGreaterThan(100);
    for (const [path, t] of all) {
      expect(TIERS, path.join('.')).toContain(path[0]);
      expect(typeof t.$type, path.join('.')).toBe('string');
      resolveValue(t); // every reference resolves
    }
  });

  it('component tokens reference semantic or component tokens only', () => {
    for (const [path, t] of leaves(tokens.component)) {
      if (typeof t.$value === 'string' && REF.test(t.$value)) {
        expect(t.$value, `component.${path.join('.')}`).toMatch(/^\{(semantic|component)\./);
      }
    }
  });
});

describe('light roles for the site', () => {
  // Same names as the dark semantic set; every one must override an existing role.
  const light = tokens['semantic-light'] as Json;
  const lum = (path: string): number => {
    const t = lookup(`semantic-light.${path}`) ?? lookup(`semantic.${path}`);
    const v = resolveValue(t!) as { components: [number, number, number] };
    return luminance(v.components);
  };
  const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

  it('only overrides roles that exist in the dark set', () => {
    for (const [path] of leaves(light)) expect(lookup(`semantic.${path.join('.')}`), path.join('.')).toBeDefined();
  });

  it('text, links and controls clear WCAG AA on every light surface', () => {
    const surfaces = ['surface.ground', 'surface.sunken', 'surface.panel', 'surface.raised', 'surface.hover', 'surface.selected'];
    for (const bg of surfaces) {
      for (const fg of ['text.primary', 'text.muted', 'text.link', 'text.link-hover']) {
        expect(ratio(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(ratio('border.control', bg), `border.control on ${bg}`).toBeGreaterThanOrEqual(3);
      expect(ratio('border.focus', bg), `border.focus on ${bg}`).toBeGreaterThanOrEqual(3);
    }
    expect(ratio('text.on-action', 'action.primary')).toBeGreaterThanOrEqual(4.5);
    expect(ratio('text.on-action', 'action.primary-hover')).toBeGreaterThanOrEqual(4.5);
    for (const [fg, bg] of [['text.ok', 'surface.ok'], ['text.warn', 'surface.warn'], ['text.error', 'surface.error'], ['text.primary', 'surface.error'], ['text.primary', 'surface.warn']]) {
      expect(ratio(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(ratio('state.done', 'state.track')).toBeGreaterThanOrEqual(3);
    expect(ratio('state.progress', 'state.track')).toBeGreaterThanOrEqual(3);
  });
});

describe('DESIGN.md contrast table', () => {
  let pairs: Pair[] = [];
  beforeAll(() => {
    pairs = contrastPairs();
  });

  it('lists the pairs', () => {
    expect(pairs.length).toBeGreaterThanOrEqual(20);
    for (const p of pairs) expect(Object.keys(MINIMUM), `${p.fg} on ${p.bg}`).toContain(p.kind);
  });

  it('every pair meets WCAG 2.2 AA (4.5:1 text, 3:1 large text and control boundaries)', () => {
    const failures = pairs
      .map((p) => ({ ...p, ratio: contrast(p.fg, p.bg) }))
      .filter((p) => p.ratio < MINIMUM[p.kind])
      .map((p) => `${p.fg} on ${p.bg}: ${p.ratio.toFixed(2)} < ${MINIMUM[p.kind]}`);
    expect(failures).toEqual([]);
  });

  it('covers every semantic text colour and the control boundary', () => {
    const fgs = new Set(pairs.map((p) => p.fg));
    const texts = leaves((tokens.semantic as Json).text)
      .map(([p]) => `text.${p.join('.')}`)
      .filter((n) => n !== 'text.disabled'); // disabled controls are exempt (WCAG 1.4.3)
    for (const t of texts) expect(fgs, t).toContain(t);
    expect(pairs.some((p) => p.fg === 'border.control' && p.kind === 'boundary')).toBe(true);
  });
});

describe('generated tokens.css', () => {
  it('exists and matches design/tokens.json (npm run tokens)', () => {
    expect(existsSync(CSS_PATH)).toBe(true);
    execFileSync(process.execPath, ['scripts/tokens-css.mjs', '--check'], { cwd: APP, stdio: 'pipe' });
  });

  it('defines every semantic and component token on .scalir-tool, and no primitive', () => {
    const css = readFileSync(CSS_PATH, 'utf8');
    expect(css).toMatch(/\.scalir-tool\s*\{/);
    const { main } = cssBlocks(css);
    for (const tier of ['semantic', 'component'] as const) {
      for (const [p] of leaves(tokens[tier])) expect(main.has(`--sc-${p.join('-')}`), p.join('.')).toBe(true);
    }
    for (const [p] of leaves(tokens.primitive)) {
      expect(main.has(`--sc-${p.join('-')}`), `primitive ${p.join('.')} leaked`).toBe(false);
    }
    expect(css).not.toMatch(/--sc-primitive/);
    // No primitive reference survives: they resolve to literal values.
    expect(css).not.toMatch(/\{primitive\./);
    // Every var() it uses is one it defines.
    for (const [, v] of main) {
      for (const used of v.matchAll(/var\((--sc-[a-z0-9-]+)\)/g)) expect(main.has(used[1]), used[1]).toBe(true);
    }
  });

  it('sets every --sc-duration-* to 0ms under prefers-reduced-motion: reduce', () => {
    const { main, reduced } = cssBlocks(readFileSync(CSS_PATH, 'utf8'));
    const durations = [...main.keys()].filter((k) => k.startsWith('--sc-duration-'));
    expect(durations.length).toBeGreaterThanOrEqual(4);
    for (const d of durations) {
      expect(main.get(d), d).toMatch(/^[1-9]\d*ms$/);
      expect(reduced.get(d), `${d} under reduced motion`).toBe('0ms');
    }
    // Nothing outside the duration scale carries a time value, so the switch-off is complete.
    for (const [k, v] of main) if (!k.startsWith('--sc-duration-')) expect(v, k).not.toMatch(/^\d+m?s$/);
  });
});

describe('design/scalir-tokens.css (the website copies it)', () => {
  it('is generated on :root, up to date, with no primitive tier', () => {
    expect(existsSync(SITE_CSS_PATH)).toBe(true);
    execFileSync(process.execPath, ['scripts/tokens-css.mjs', '--check'], { cwd: APP, stdio: 'pipe' });
    const css = readFileSync(SITE_CSS_PATH, 'utf8');
    expect(css).toMatch(/^:root\s*\{/m);
    expect(css).not.toMatch(/\.scalir-tool/);
    const { main, reduced } = cssBlocks(css);
    for (const tier of ['semantic', 'component'] as const) {
      for (const [p] of leaves(tokens[tier])) expect(main.has(`--sc-${p.join('-')}`), p.join('.')).toBe(true);
    }
    for (const [p] of leaves(tokens.primitive)) expect(main.has(`--sc-${p.join('-')}`), `primitive ${p.join('.')}`).toBe(false);
    expect(css).not.toMatch(/--sc-primitive/);
    for (const d of [...main.keys()].filter((k) => k.startsWith('--sc-duration-'))) expect(reduced.get(d), d).toBe('0ms');
  });
});
