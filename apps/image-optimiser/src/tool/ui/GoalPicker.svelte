<script lang="ts">
  // "What are these images for?": five goal pills and the recipe line under them, which restates
  // the settings in numbers after every change (goal, format or fine-tune). Compact (the full
  // app's settings group, whose header already asks the question and names the goal): the
  // question is kept for screen readers only, the recipe drops the goal's name (the header and
  // the pressed pill say it), and pills and recipe are smaller on fine pointers.
  // The PDF tool passes `pdf` instead: its four purposes, and a line that says what each does.
  import { GOALS, goalById, describeSettings, type GoalId } from '../../core/goals';
  import { PDF_GOALS, pdfGoalById, type PdfGoalId } from '../../pdf/goals';
  import type { UiOpts } from '../../lib/persist';

  type Props =
    | { opts: UiOpts; onPick: (id: GoalId) => void; compact?: boolean; pdf?: undefined }
    | { pdf: { goal: PdfGoalId; onPick: (id: PdfGoalId) => void }; opts?: undefined; onPick?: undefined; compact?: boolean };
  let { opts, onPick, compact = false, pdf }: Props = $props();

  const uid = $props.id();
  const qid = `${uid}-goal-q`;

  let items = $derived(pdf ? PDF_GOALS : GOALS);
  let pressed = $derived(pdf ? pdf.goal : opts?.goal);
  let goal = $derived(pdf ? pdfGoalById(pdf.goal) : goalById(opts?.goal ?? ''));
  let recipe = $derived.by(() => {
    if (pdf) {
      const g = pdfGoalById(pdf.goal)!;
      return `${g.blurb} Pictures at ${g.ppi} pixels per inch. Text is never changed.`;
    }
    return describeSettings(opts!);
  });
  const pick = (id: string) => (pdf ? pdf.onPick(id as PdfGoalId) : onPick!(id as GoalId));
</script>

<div class="sc-goals" class:sc-goals--compact={compact}>
  <p class="sc-question" class:sc-vh={compact} id={qid}>{pdf ? 'What is this PDF for?' : 'What are these images for?'}</p>
  <div class="sc-pills" role="group" aria-labelledby={qid}>
    {#each items as g (g.id)}
      <button
        type="button"
        class="sc-pill"
        aria-pressed={pressed === g.id}
        data-track={pdf ? 'pdf-goal' : 'preset'}
        data-track-value={g.label}
        onclick={() => pick(g.id)}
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
