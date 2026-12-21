#!/usr/bin/env node
// Generates src/tool/ui/tokens.css from the repo-root design/tokens.json (W3C Design Tokens 2025.10).
//
//   node scripts/tokens-css.mjs          write both files (npm run tokens): the tool's (.scalir-tool) and the site's (:root)
//   node scripts/tokens-css.mjs --check  exit 1 if the file is missing or out of date
//
// Rules:
// - Only the semantic and component tiers become CSS variables: `--sc-<path>` on `.scalir-tool`,
//   the tier name dropped (semantic.text.muted -> --sc-text-muted).
// - A reference to a primitive resolves to its literal value; a reference to a semantic or
//   component token becomes var(--sc-...), so one semantic change re-themes every component.
// - Every --sc-duration-* is re-declared as 0ms inside @media (prefers-reduced-motion: reduce).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TOKENS = resolve(APP, '../../design/tokens.json');
// The tool is dark: its file carries the semantic set as written. The site reads on light, so its
// file carries `semantic-light` merged over the semantic set on :root, and the dark set again on
// `.sd-on-dark` / `.sc-on-dark` for the hero, footer and statement panels (the pack's own class).
const OUTS = [
  { path: resolve(APP, 'src/tool/ui/tokens.css'), blocks: [{ selector: '.scalir-tool' }], label: 'src/tool/ui/tokens.css' },
  {
    path: resolve(APP, '../../design/scalir-tokens.css'),
    blocks: [{ selector: ':root', light: true }, { selector: '.sd-on-dark,\n.sc-on-dark', note: 'Dark roles, for anything on Ink or Night.' }],
    label: 'design/scalir-tokens.css',
  },
];
const EMITTED_TIERS = ['semantic', 'component'];
const REF = /^\{([^}]+)\}$/;

function isToken(node) {
  return node !== null && typeof node === 'object' && '$value' in node;
}

function leaves(node, path = []) {
  if (isToken(node)) return [[path, node]];
  if (node === null || typeof node !== 'object') return [];
  return Object.entries(node)
    .filter(([k]) => !k.startsWith('$'))
    .flatMap(([k, v]) => leaves(v, [...path, k]));
}

function lookup(root, path) {
  let n = root;
  for (const part of path.split('.')) {
    if (n === null || typeof n !== 'object' || !(part in n)) throw new Error(`Unresolved reference {${path}}`);
    n = n[part];
  }
  if (!isToken(n)) throw new Error(`{${path}} is a group, not a token`);
  return n;
}

const varName = (path) => `--sc-${path.join('-')}`;

const dim = (v) => (typeof v === 'object' ? `${v.value}${v.unit}` : String(v));

function color(v) {
  const alpha = v.alpha ?? 1;
  if (alpha === 1 && v.hex) return v.hex;
  if (v.colorSpace !== 'srgb') throw new Error(`Only srgb colours are supported, got ${v.colorSpace}`);
  const [r, g, b] = v.components.map((c) => Math.round(c * 255));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function family(v) {
  const list = Array.isArray(v) ? v : [v];
  const generic = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-[a-z-]+|-apple-system|math|emoji)$/;
  return list.map((f) => (generic.test(f) ? f : `"${f}"`)).join(', ');
}

/** CSS text for a token's value; references to primitives resolve, others become var(). */
function css(root, token) {
  const v = token.$value;
  if (typeof v === 'string' && REF.test(v)) {
    const path = v.match(REF)[1];
    if (path.startsWith('primitive.')) return css(root, lookup(root, path));
    lookup(root, path); // must exist
    return `var(${varName(path.split('.').slice(1))})`;
  }
  const sub = (x) => (typeof x === 'string' && REF.test(x) ? css(root, { $value: x }) : null);
  switch (token.$type) {
    case 'color':
      return color(v);
    case 'dimension':
    case 'duration':
      return dim(v);
    case 'number': {
      const unit = token.$extensions?.['org.scalir.unit'] ?? '';
      return `${v}${unit}`;
    }
    case 'fontWeight':
      return String(v);
    case 'fontFamily':
      return family(v);
    case 'cubicBezier':
      return `cubic-bezier(${v.join(', ')})`;
    case 'shadow': {
      const list = Array.isArray(v) ? v : [v];
      return list
        .map((s) => {
          const c = sub(s.color) ?? color(s.color);
          const parts = [s.offsetX, s.offsetY, s.blur, s.spread].map(dim);
          return `${s.inset ? 'inset ' : ''}${parts.join(' ')} ${c}`;
        })
        .join(', ');
    }
    default:
      throw new Error(`Unsupported $type ${token.$type}`);
  }
}

/** The tree with `semantic-light` merged over `semantic` (same paths, new values). */
export function withLight(root) {
  const merged = structuredClone(root);
  const over = root['semantic-light'] ?? {};
  for (const [path, token] of leaves(over)) {
    let n = merged.semantic;
    for (const part of path.slice(0, -1)) n = n[part];
    n[path[path.length - 1]] = token;
  }
  return merged;
}

function block(root, selector, durationsOut) {
  const lines = [];
  const durations = [];
  for (const tier of EMITTED_TIERS) {
    if (!root[tier]) throw new Error(`tokens.json has no ${tier} tier`);
    lines.push(`  /* ${tier} */`);
    for (const [path, token] of leaves(root[tier])) {
      const name = varName(path);
      if (token.$type === 'duration') {
        if (path[0] !== 'duration') {
          throw new Error(`${tier}.${path.join('.')}: durations belong in semantic duration.* so reduced motion can zero them`);
        }
        durations.push(name);
      }
      lines.push(`  ${name}: ${css(root, token)};`);
    }
  }
  durationsOut.push(...durations);
  return [`${selector} {`, ...lines, '}'].join('\n');
}

export function generate(root, selector = '.scalir-tool', opts = {}) {
  const blocks = opts.blocks ?? [{ selector }];
  const durations = [];
  const body = blocks.map((b) => {
    const text = block(b.light ? withLight(root) : root, b.selector, b.light || blocks.indexOf(b) === 0 ? durations : []);
    return b.note ? `/* ${b.note} */\n${text}` : text;
  });
  const motionSelector = blocks.map((b) => b.selector).join(', ');
  return [
    '/* Generated by scripts/tokens-css.mjs from design/tokens.json. Do not edit; run `npm run tokens`. */',
    body.join('\n\n'),
    '',
    '@media (prefers-reduced-motion: reduce) {',
    `  ${motionSelector} {`,
    ...durations.map((d) => `    ${d}: 0ms;`),
    '  }',
    '}',
    '',
  ].join('\n');
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = JSON.parse(readFileSync(TOKENS, 'utf8'));
  const check = process.argv.includes('--check');
  let stale = false;
  for (const o of OUTS) {
    const out = generate(root, o.blocks[0].selector, { blocks: o.blocks });
    if (check) {
      let current = '';
      try {
        current = readFileSync(o.path, 'utf8');
      } catch {
        // missing counts as out of date
      }
      if (current !== out) {
        console.error(`${o.label} is out of date with design/tokens.json. Run \`npm run tokens\`.`);
        stale = true;
      }
    } else {
      mkdirSync(dirname(o.path), { recursive: true });
      writeFileSync(o.path, out);
      console.log(`Wrote ${o.path}`);
    }
  }
  if (stale) process.exit(1);
}
