// The visitor's own presets come from storage shared with older builds and, in the full app, from
// the site's tab (handover). The UI reads every field of a preset when it lists it, so one bad
// entry could break the full app on every visit: only well-formed presets are sent, taken or kept.
import type { Preset } from '../core/presets';
import type { OutputFormat } from '../core/types';

const FORMATS: readonly OutputFormat[] = ['auto', 'jpeg', 'png', 'webp', 'avif'];

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const optStr = (v: unknown) => v === undefined || typeof v === 'string';

export function isValidPreset(p: unknown): p is Preset {
  if (!isObj(p) || typeof p.id !== 'string' || !p.id) return false;
  if (typeof p.name !== 'string' || !p.name.trim()) return false;
  if (!optStr(p.blurb) || !optStr(p.savings)) return false;
  const o = p.opts;
  return (
    isObj(o) &&
    num(o.maxDim) && o.maxDim >= 1 &&
    num(o.maxBytes) && o.maxBytes > 0 &&
    FORMATS.includes(o.outputFormat as OutputFormat) &&
    num(o.qualityFloor) && o.qualityFloor >= 1 && o.qualityFloor <= 100 &&
    typeof o.allowWebp === 'boolean'
  );
}

/** The well-formed presets of a list, first of each id kept (the lists are keyed by id). */
export function validPresets(list: unknown): Preset[] {
  if (!Array.isArray(list)) return [];
  const ids = new Set<string>();
  const out: Preset[] = [];
  for (const p of list) {
    if (!isValidPreset(p) || ids.has(p.id)) continue;
    ids.add(p.id);
    out.push(p);
  }
  return out;
}

/**
 * The value an analytics event carries for a preset: the built-in preset's name, and 'custom' for
 * one the visitor saved (its name is their own text and is never sent).
 */
export function presetEventValue(p: Pick<Preset, 'name' | 'origin'>): string {
  return p.origin === 'custom' ? 'custom' : p.name;
}
