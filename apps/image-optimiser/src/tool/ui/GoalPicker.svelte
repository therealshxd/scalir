<script lang="ts">
  // "What are these images for?": five goal pills and the recipe line under them, which restates
  // the settings in numbers after every change (goal, format or fine-tune).
  import { GOALS, goalById, describeSettings, type GoalId } from '../../core/goals';
  import type { UiOpts } from '../../lib/persist';

  let { opts, onPick }: { opts: UiOpts; onPick: (id: GoalId) => void } = $props();

  const uid = $props.id();
  const qid = `${uid}-goal-q`;

  let goal = $derived(goalById(opts.goal ?? ''));
  let recipe = $derived(describeSettings(opts));
</script>

<div class="sc-goals">
  <p class="sc-question" id={qid}>What are these images for?</p>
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
  <p class="sc-recipe"><strong>{goal ? goal.label : 'Your settings'}.</strong> {recipe}</p>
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
</style>
