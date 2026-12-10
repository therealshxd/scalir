import { describe, it, expect } from 'vitest';
import { GOALS, goalById, QUALITY_FLOOR, qualityLevelOf, describeSettings } from '../src/core/goals';
import { NO_RESIZE } from '../src/core/presets';

describe('goals', () => {
  it('GOALS match the design', () => {
    expect(GOALS.map((g) => g.id)).toEqual(['web', 'email', 'social', 'tiny', 'best']);
    expect(goalById('social')!.settings).toEqual({ resizeMode: 'longest', maxDim: 1080, maxMB: 0.5, outputFormat: 'jpeg', qualityFloor: 60, allowWebp: false });
    expect(goalById('best')!.settings.maxDim).toBe(3000);
    expect(goalById('nope')).toBeUndefined();
  });
  it('quality levels', () => {
    expect(QUALITY_FLOOR).toEqual({ good: 60, better: 70, best: 80 });
    expect([55, 60, 69, 70, 75, 80, 95].map(qualityLevelOf)).toEqual(['good', 'good', 'good', 'better', 'better', 'best', 'best']);
  });
  it('describeSettings reads as a sentence', () => {
    expect(describeSettings({ resizeMode: 'longest', maxDim: 1920, maxMB: 1, outputFormat: 'webp' })).toBe('Up to 1920 px, under 1 MB each, saved as WebP.');
    expect(describeSettings({ resizeMode: 'longest', maxDim: NO_RESIZE, maxMB: 0.5, outputFormat: 'auto' })).toBe('Full size, under 0.5 MB each, saved as the best format for each image.');
    expect(describeSettings({ resizeMode: 'longest', maxDim: 1600, maxMB: 1, outputFormat: 'jpeg' })).toBe('Up to 1600 px, under 1 MB each, saved as JPG.');
  });
});
