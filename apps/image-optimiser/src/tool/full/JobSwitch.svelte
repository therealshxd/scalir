<script lang="ts">
  // The first decision on the PDF side: what to do with the PDFs. A segmented control at the start
  // of the purpose band. Under 560 px the labels are the short ones; the full names stay as the
  // buttons' accessible names.
  import { JOBS, type Job } from '../jobs';

  let { job, onPick }: { job: Job; onPick: (j: Job) => void } = $props();
</script>

<div class="sc-seg sc-jobs" role="group" aria-label="What do you want to do?">
  {#each JOBS as j (j.id)}
    <button type="button" aria-pressed={job === j.id} aria-label={j.label} data-track="pdf-job" data-track-value={j.label} onclick={() => onPick(j.id)}>
      <span class="sc-job-long" aria-hidden="true">{j.label}</span><span class="sc-job-short" aria-hidden="true">{j.short}</span>
    </button>
  {/each}
</div>

<style>
  .sc-job-short { display: none; }
  @media (max-width: 559px) {
    .sc-job-long { display: none; }
    .sc-job-short { display: inline; }
    .sc-jobs { display: flex; }
    .sc-jobs > :global(button) { flex: 1 1 auto; min-width: 0; padding-inline: var(--sc-space-xs); }
  }
</style>
