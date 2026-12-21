<script lang="ts">
  // The results body: the status line and the running total, the batch actions, then the ledger
  // (one row per file in queue order, the total under a rule). Replaces the drop zone once files
  // are in. The after figure counts down as each file lands; the live region announces only the
  // finished total, so a screen reader is not read every step.
  import { untrack } from 'svelte';
  import type { RowResult } from '../session.svelte';
  import Icon from './Icon.svelte';
  import ResultRow from './ResultRow.svelte';
  import { fmtTotal, runningTotal, statusLine } from './format';

  interface Props {
    queue: readonly { name: string; bytes: Uint8Array; size: number }[];
    results: readonly (RowResult | undefined)[];
    processing: boolean;
    dragging: boolean;
    canSaveFolder: boolean;
    onAddMore: () => void;
    onDownloadAll: () => void;
    onSaveFolder: () => void;
    onCompare: (i: number, opener: HTMLElement) => void;
    onDownload: (i: number) => void;
  }
  let {
    queue, results, processing, dragging, canSaveFolder,
    onAddMore, onDownloadAll, onSaveFolder, onCompare, onDownload,
  }: Props = $props();

  let totals = $derived(runningTotal(queue, results));
  let status = $derived(statusLine(totals, processing));
  let outputs = $derived(results.filter((r) => r && r.status === 'ok' && r.outBytes).length);
  let finished = $derived(!processing && totals.count > 0 && totals.done === totals.count);
  let announce = $derived(
    finished ? `${status}. ${fmtTotal(totals.before)} to ${fmtTotal(totals.after)}.` : '',
  );

  // ---- The counting total ----
  // Both figures ease to their new value over the count duration token. Under reduced motion
  // the token is 0ms, so the final value shows at once.
  let head: HTMLElement | undefined = $state();
  let shownBefore = $state(0);
  let shownAfter = $state(0);

  function countMs(): number {
    if (!head) return 0;
    const v = getComputedStyle(head).getPropertyValue('--sc-duration-count').trim();
    const n = parseFloat(v);
    if (!Number.isFinite(n)) return 0;
    return v.endsWith('ms') ? n : v.endsWith('s') ? n * 1000 : n;
  }
  // Exponential ease-out, the shape of the easing.out token.
  const ease = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

  $effect(() => {
    const toBefore = totals.before;
    const toAfter = totals.after;
    const fromBefore = untrack(() => shownBefore);
    const fromAfter = untrack(() => shownAfter);
    const ms = countMs();
    if (ms <= 0 || (fromBefore === 0 && fromAfter === 0)) {
      shownBefore = toBefore; shownAfter = toAfter;
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = ease(Math.min(1, (now - t0) / ms));
      shownBefore = fromBefore + (toBefore - fromBefore) * k;
      shownAfter = fromAfter + (toAfter - fromAfter) * k;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    // animation frames stop in a hidden or throttled tab; the figures must still land on the
    // numbers the rows show, so a timer settles them at the end of the count whatever the frames did.
    const settle = setTimeout(() => { shownBefore = toBefore; shownAfter = toAfter; }, ms + 60);
    return () => { cancelAnimationFrame(raf); clearTimeout(settle); };
  });
</script>

<div class="sc-results" class:sc-results--drag={dragging}>
  <div class="sc-results-head" bind:this={head}>
    <div class="sc-summary">
      <p class="sc-status">{status}</p>
      {#if processing || outputs > 0}
        <p class="sc-total">
          <span class="sc-total-before">{fmtTotal(shownBefore)}</span>
          <span class="sc-to">to</span>
          <span class="sc-total-after" class:sc-total-after--warn={totals.pct < 0}>{fmtTotal(shownAfter)}</span>
        </p>
      {/if}
      <p class="sc-vh" role="status">{announce}</p>
    </div>
    <div class="sc-head-actions">
      <button type="button" class="sc-btn sc-btn--secondary" onclick={onAddMore}>
        <Icon name="plus" />Add more
      </button>
      {#if canSaveFolder}
        <button
          type="button"
          class="sc-btn sc-btn--secondary"
          data-track="save-folder"
          disabled={processing || outputs === 0}
          onclick={onSaveFolder}
        ><Icon name="folder" />Save all to folder</button>
      {/if}
      <button
        type="button"
        class="sc-btn sc-btn--primary"
        data-track="download-zip"
        disabled={processing || outputs === 0}
        onclick={onDownloadAll}
      ><Icon name="down" />Download all (ZIP)</button>
    </div>
  </div>

  <div class="sc-ledger" role="table" aria-label="Your images, before and after">
    <div class="sc-lrow-head" role="row">
      <span role="columnheader">File</span>
      <span role="columnheader" class="sc-num">Before</span>
      <span role="columnheader" class="sc-num">After</span>
      <span role="columnheader" class="sc-num sc-col-saved">Saved</span>
      <span role="columnheader"><span class="sc-vh">Actions</span></span>
    </div>
    {#each queue as item, i (i)}
      <ResultRow index={i} {item} result={results[i]} {processing} {onCompare} {onDownload} />
    {/each}
    {#if totals.count > 1}
      <div class="sc-lrow-total" role="row">
        <span role="cell">{processing ? `So far, ${totals.done} of ${totals.count} images` : `Total, ${totals.count} images`}</span>
        <span role="cell" class="sc-num sc-fig sc-before">{fmtTotal(totals.before)}</span>
        <span role="cell" class="sc-num sc-after" class:sc-after--warn={totals.pct < 0}>
          <span class="sc-fig">{fmtTotal(totals.after)}</span>
          <span class="sc-after-note sc-fig">{totals.pct >= 0 ? `${totals.pct}% smaller` : `${-totals.pct}% larger`}</span>
        </span>
        <span role="cell" class="sc-num sc-fig sc-col-saved" class:sc-ok={totals.pct >= 0}>
          {totals.pct >= 0 ? `${totals.pct}% smaller` : `${-totals.pct}% larger`}
        </span>
        <span role="cell"></span>
      </div>
    {/if}
  </div>

  {#if dragging}
    <div class="sc-drop-over" aria-hidden="true">
      <Icon name="upload" class="sc-drop-over-icon" />
      <span>Drop to add them</span>
    </div>
  {/if}
</div>

<style>
  .sc-results {
    position: relative;
    --sc-ledger-cols: minmax(0, 1fr) calc(var(--sc-space-2xl) * 2) calc(var(--sc-space-2xl) * 2)
      calc(var(--sc-space-3xl) * 2) max-content;
  }

  .sc-results-head {
    display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between;
    gap: var(--sc-space-md) var(--sc-space-lg);
    margin-block-end: var(--sc-space-lg);
  }
  .sc-status { color: var(--sc-text-muted); font-variant-numeric: tabular-nums; }
  .sc-total {
    margin-block-start: var(--sc-space-3xs);
    font-size: var(--sc-font-size-total);
    font-weight: var(--sc-font-weight-bold);
    line-height: var(--sc-font-leading-snug);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .sc-to {
    font-size: var(--sc-font-size-lead);
    font-weight: var(--sc-font-weight-regular);
    color: var(--sc-text-muted);
    margin-inline: var(--sc-space-2xs);
  }
  .sc-total-after { color: var(--sc-text-ok); }
  .sc-total-after--warn { color: var(--sc-text-warn); }
  .sc-head-actions { display: flex; flex-wrap: wrap; gap: var(--sc-space-sm); }

  /* One grid for the whole ledger; every row is a subgrid of it, so the columns line up from
     the header to the total whatever the content. */
  .sc-ledger {
    display: grid; grid-template-columns: var(--sc-ledger-cols);
    column-gap: var(--sc-space-md);
  }
  .sc-lrow-head, .sc-lrow-total {
    grid-column: 1 / -1;
    display: grid; grid-template-columns: subgrid; align-items: center;
  }
  .sc-lrow-head {
    padding-block-end: var(--sc-space-xs);
    color: var(--sc-text-muted);
    font-size: var(--sc-font-size-small);
    font-weight: var(--sc-font-weight-semibold);
    letter-spacing: var(--sc-font-tracking-small);
  }
  .sc-lrow-total {
    padding-block: var(--sc-space-md) 0;
    border-block-start: var(--sc-size-hairline) solid var(--sc-ledger-total-rule);
    font-weight: var(--sc-font-weight-bold);
  }
  .sc-lrow-total .sc-fig { font-weight: var(--sc-font-weight-bold); }
  .sc-num { text-align: end; font-variant-numeric: tabular-nums; }
  .sc-before { color: var(--sc-ledger-before); }
  .sc-after { color: var(--sc-ledger-after); display: flex; flex-direction: column; align-items: flex-end; }
  .sc-after--warn { color: var(--sc-text-warn); }
  .sc-after-note { display: none; font-size: var(--sc-font-size-small); line-height: var(--sc-font-leading-compact); }
  .sc-col-saved:not(.sc-ok) { color: var(--sc-text-warn); }
  .sc-lrow-head .sc-col-saved { color: var(--sc-text-muted); }

  /* While files are dragged over the page with results showing. */
  .sc-drop-over {
    position: absolute; inset: calc(-1 * var(--sc-space-xs));
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: var(--sc-space-xs);
    background: var(--sc-dropzone-bg-active);
    border: var(--sc-size-hairline) solid var(--sc-dropzone-border-active);
    border-radius: var(--sc-dropzone-radius);
    font-size: var(--sc-font-size-heading);
    font-weight: var(--sc-font-weight-bold);
    pointer-events: none;
  }
  .sc-drop-over :global(.sc-drop-over-icon) {
    width: var(--sc-space-xl); height: var(--sc-space-xl); color: var(--sc-action-primary);
  }

  @container sc-tool (max-width: 859px) {
    .sc-results {
      --sc-ledger-cols: minmax(0, 1fr) calc(var(--sc-space-3xl) + var(--sc-space-md))
        calc(var(--sc-space-2xl) * 2) max-content;
    }
    .sc-col-saved { display: none; }
    .sc-after-note { display: block; }
  }

  @container sc-tool (max-width: 559px) {
    /* The one thing most visitors want first and full width, the two helpers sharing a line. */
    .sc-head-actions { width: 100%; gap: var(--sc-space-xs); }
    .sc-head-actions :global(.sc-btn--primary) { flex: 1 1 100%; order: -1; }
    .sc-head-actions :global(.sc-btn--secondary) { flex: 1 1 auto; padding-inline: var(--sc-space-sm); }
    .sc-results { --sc-ledger-cols: minmax(0, 1fr); }
    .sc-lrow-head { display: none; }
    /* The total line would repeat the figure above word for word at this width. */
    .sc-lrow-total { display: none; }
  }
</style>
