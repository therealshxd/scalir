import { goalById, type GoalId } from '../core/goals';
import type { OutputFormat } from '../core/types';

export interface StartSettings {
  goal?: GoalId;
  format?: OutputFormat;
}

const FORMATS: readonly OutputFormat[] = ['auto', 'jpeg', 'png', 'webp', 'avif'];

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const FULL_APP_URL: string = env.VITE_FULL_APP_URL || 'https://app.scalir.org/';

export const HANDOVER_ORIGINS: string[] = (env.VITE_HANDOVER_ORIGINS ?? 'https://scalir.org,https://scalir.shad.digital')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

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
  const q = new URLSearchParams();
  if (start.goal) q.set('goal', start.goal);
  if (start.format) q.set('format', start.format);
  if (handover) {
    q.set('handover', '1');
    q.set('from', handover.from);
  }
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}
