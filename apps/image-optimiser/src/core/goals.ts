// The five goals shown in the redesigned tool. Each fills the same settings the old preset
// panels did, using UiOpts field names (maxMB, not bytes).
import type { UiOpts } from '../lib/persist';
import { NO_RESIZE } from './presets';

export type GoalId = 'web' | 'email' | 'social' | 'tiny' | 'best';

export interface Goal {
  id: GoalId;
  label: string;
  settings: Pick<UiOpts, 'resizeMode' | 'maxDim' | 'maxMB' | 'outputFormat' | 'qualityFloor' | 'allowWebp'>;
}

export const GOALS: readonly Goal[] = [
  { id: 'web', label: 'Website', settings: { resizeMode: 'longest', maxDim: 1920, maxMB: 1, outputFormat: 'webp', qualityFloor: 60, allowWebp: true } },
  { id: 'email', label: 'Email', settings: { resizeMode: 'longest', maxDim: 1600, maxMB: 1, outputFormat: 'jpeg', qualityFloor: 60, allowWebp: false } },
  { id: 'social', label: 'Social', settings: { resizeMode: 'longest', maxDim: 1080, maxMB: 0.5, outputFormat: 'jpeg', qualityFloor: 60, allowWebp: false } },
  { id: 'tiny', label: 'Smallest', settings: { resizeMode: 'longest', maxDim: 1000, maxMB: 0.5, outputFormat: 'webp', qualityFloor: 55, allowWebp: true } },
  { id: 'best', label: 'Best quality', settings: { resizeMode: 'longest', maxDim: 3000, maxMB: 3, outputFormat: 'auto', qualityFloor: 75, allowWebp: true } },
];

export function goalById(id: string): Goal | undefined {
  return GOALS.find((g) => g.id === id);
}

export type QualityLevel = 'good' | 'better' | 'best';

export const QUALITY_FLOOR: Record<QualityLevel, number> = { good: 60, better: 70, best: 80 };

export function qualityLevelOf(floor: number): QualityLevel {
  if (floor >= QUALITY_FLOOR.best) return 'best';
  if (floor >= QUALITY_FLOOR.better) return 'better';
  return 'good';
}

const FORMAT_NAME: Record<UiOpts['outputFormat'], string> = {
  auto: 'the best format for each image', jpeg: 'JPG', png: 'PNG', webp: 'WebP', avif: 'AVIF',
};

export function describeSettings(
  o: Pick<UiOpts, 'maxDim' | 'maxMB' | 'outputFormat' | 'resizeMode'>,
): string {
  const size = o.resizeMode !== 'longest' ? 'Resized' : o.maxDim >= NO_RESIZE ? 'Full size' : `Up to ${o.maxDim} px`;
  return `${size}, under ${Number(o.maxMB.toFixed(2))} MB each, saved as ${FORMAT_NAME[o.outputFormat]}.`;
}
