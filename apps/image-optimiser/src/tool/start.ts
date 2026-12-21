import { goalById, type GoalId } from '../core/goals';
import type { OutputFormat } from '../core/types';

export interface StartSettings {
  goal?: GoalId;
  format?: OutputFormat;
  // Page presets beyond the goal and format. They go through the session's sanitise, so a value
  // that is null or invalid is ignored.
  settings?: { maxDim?: number | null; maxMB?: number | null; qualityFloor?: number | null };
}

const FORMATS: readonly OutputFormat[] = ['auto', 'jpeg', 'png', 'webp', 'avif'];

export function parseOrigins(raw: string | undefined, fallback: string[]): string[] {
  if (!raw || !raw.trim()) return fallback;
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const t = part.trim();
    if (!t) continue;
    try {
      const o = new URL(t).origin;
      if (o !== 'null' && !out.includes(o)) out.push(o);
    } catch {
      // drop invalid entries
    }
  }
  return out;
}

export const FULL_APP_URL: string = import.meta.env.VITE_FULL_APP_URL?.trim() || 'https://app.scalir.org/';

export const HANDOVER_ORIGINS: string[] = parseOrigins(import.meta.env.VITE_HANDOVER_ORIGINS, [
  'https://scalir.org',
  'https://scalir.shad.digital',
]);

export function readStart(search: string): StartSettings & { handoverFrom?: string } {
  const q = new URLSearchParams(search);
  const out: StartSettings & { handoverFrom?: string } = {};
  const goal = q.get('goal');
  if (goal && goalById(goal)) out.goal = goal as GoalId;
  const format = q.get('format');
  if (format && (FORMATS as readonly string[]).includes(format)) out.format = format as OutputFormat;
  const from = q.get('from');
  if (q.get('handover') === '1' && from) out.handoverFrom = from;
  return out;
}

export function fullAppUrl(base: string, start: StartSettings, handover?: { from: string }): string {
  const u = new URL(base);
  if (start.goal) u.searchParams.set('goal', start.goal);
  if (start.format) u.searchParams.set('format', start.format);
  if (handover) {
    u.searchParams.set('handover', '1');
    u.searchParams.set('from', handover.from);
  }
  return u.toString();
}
