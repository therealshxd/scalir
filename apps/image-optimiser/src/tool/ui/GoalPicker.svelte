<script lang="ts">
  // "What are these images for?": five goal pills and the recipe line under them, which restates
  // the settings in numbers after every change (goal, format or fine-tune). Compact (the full
  // app's settings group, whose header already asks the question and names the goal): the
  // question is kept for screen readers only, the recipe drops the goal's name (the header and
  // the pressed pill say it), and pills and recipe are smaller on fine pointers.
  import { GOALS, goalById, describeSettings, type GoalId } from '../../core/goals';
  import type { UiOpts } from '../../lib/persist';

  let { opts, onPick, compact = false }: { opts: UiOpts; onPick: (id: GoalId) => void; compact?: boolean } = $props();

  const uid = $props.id();
  const qid = `${uid}-goal-q`;

  let goal = $derived(goalById(opts.goal ?? ''));
  let recipe = $derived(describeSettings(opts));
</script>

<div class="sc-goals" class:sc-goals--compact={compact}>
  <p class="sc-question" class:sc-vh={compact} id={qid}>What are these images for?</p>
  <div class="sc-pills" role="group" aria-labelledby={qid}>
    {#each GOALS as g (g.id)}
      <button
        type="button"
        class="sc-pill"
        aria-pressed={opts.goal === g.id}
        data-track="preset"
        data-track-value={g.label}
        onclick={() => onPick(g.id)}
      >{g.label}</button>
    {/each}
  </div>
  <p class="sc-recipe">{#if !compact}<strong>{goal ? goal.label : 'Your settings'}.</strong>{' '}{/if}{recipe}</p>
</div>

<style>
  .sc-question {
    font-size: var(--sc-font-size-lead);
    font-weight: var(--sc-font-weight-semibold);
    line-height: var(--sc-font-leading-snug);
    margin-block-end: var(--sc-space-sm);
    text-wrap: balance;
  }
  .sc-pills { display: flex; flex-wrap: wrap; gap: var(--sc-space-xs); }
  .sc-recipe {
    margin-block-start: var(--sc-space-sm);
    color: var(--sc-text-muted);
    font-variant-numeric: tabular-nums;
    text-wrap: pretty;
  }
  .sc-recipe strong { color: var(--sc-text-primary); font-weight: var(--sc-font-weight-semibold); }

  .sc-goals--compact .sc-recipe {
    font-size: var(--sc-font-size-small);
    line-height: var(--sc-font-leading-compact);
    letter-spacing: var(--sc-font-tracking-small);
  }
  @media (pointer: fine) {
    .sc-goals--compact .sc-pills :global(.sc-pill) {
      min-height: var(--sc-size-control-sm);
      padding-inline: var(--sc-space-sm);
      font-size: var(--sc-font-size-small);
    }
  }
</style>
