<script lang="ts">
  // Before and after for one image, with this image's own quality. A native <dialog> opened with
  // showModal(): the rest of the page is inert while it is open (focus cannot leave it, nothing
  // behind it can be pressed), Escape closes it, and it sits in the top layer above the page.
  // The picture, divider and quality control are shared with the full app's compare pane
  // (CompareFrame, CompareQuality, compareModel.svelte.ts). Replaces src/lib/Compare.svelte in the
  // tool; that one stays as it is for the old site.
  import { untrack } from 'svelte';
  import type { Options, OptimiseResult } from '../../core/types';
  import Icon from './Icon.svelte';
  import CompareFrame from './CompareFrame.svelte';
  import CompareQuality from './CompareQuality.svelte';
  import { createCompare, type CompareItem } from './compareModel.svelte';
  import { fmtBytes, fmtDims } from './format';

  interface Props {
    item: CompareItem;
    result: OptimiseResult;                // the row's current result (the starting "after")
    baseOpts: Partial<Options>;            // the run's options, for re-encoding at a set quality
    onApply: (r: OptimiseResult, quality: number) => void;
    onClose: () => void;
  }
  let { item, result, baseOpts, onApply, onClose }: Props = $props();

  const uid = $props.id();

  // The row's result, fixed when the dialog opens; a quality change makes model.tweaked.
  const model = createCompare(untrack(() => item), untrack(() => result), untrack(() => baseOpts));
  const baseline = model.baseline;

  let dialog: HTMLDialogElement;

  // Open as a modal on mount; close on unmount (the browser then returns focus to the opener).
  $effect(() => {
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  });

  // Escape: let the parent close (and unmount) the dialog.
  function onCancel(e: Event) { e.preventDefault(); onClose(); }
  // A click on the backdrop (the dialog element itself, outside its box) closes it too.
  function onDialogClick(e: MouseEvent) { if (e.target === dialog) onClose(); }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
  class="sc-cmp"
  bind:this={dialog}
  aria-labelledby="{uid}-title"
  oncancel={onCancel}
  onclick={onDialogClick}
>
  <div class="sc-cmp-box">
    <div class="sc-cmp-head">
      <h2 class="sc-cmp-title" id="{uid}-title">Compare {baseline.outName || item.name}</h2>
      <button type="button" class="sc-btn sc-btn--secondary sc-cmp-x" aria-label="Close compare" onclick={onClose}>
        <Icon name="close" />
      </button>
    </div>

    <CompareFrame {model} />

    <dl class="sc-cmp-facts">
      <div><dt>Original</dt><dd class="sc-fig">{fmtBytes(item.size)}, {fmtDims(baseline.origDims)}</dd></div>
      <div><dt>Optimised</dt><dd class="sc-fig" class:sc-ok={!model.larger} class:sc-cmp-warn={model.larger}>{fmtBytes(model.shown.newBytes)}, {fmtDims(model.shown.newDims)}</dd></div>
      <div><dt>Format</dt><dd>{model.fmtLabel}</dd></div>
    </dl>

    <CompareQuality
      {model}
      hintId="{uid}-hint"
      pngHint="PNG keeps every pixel, so it has no quality setting. To make this image smaller, close this and choose WebP or JPG in the Save as row."
    />

    <div class="sc-cmp-actions">
      {#if !model.lossless}
      <button
        type="button"
        class="sc-btn sc-btn--primary"
        disabled={!model.tweaked || model.busy}
        aria-describedby="{uid}-hint"
        onclick={() => model.tweaked && onApply(model.tweaked, model.quality)}
      >Use this quality</button>
      <button type="button" class="sc-btn sc-btn--secondary" disabled={!model.tweaked && !model.busy} onclick={model.reset}>Reset</button>
      {/if}
      <button type="button" class="sc-btn sc-btn--secondary" onclick={onClose}>Close</button>
    </div>
  </div>
</dialog>

<style>
  .sc-cmp {
    width: min(calc(100% - 2 * var(--sc-space-md)), calc(var(--sc-space-3xl) * 14));
    max-width: none;
    max-height: calc(100dvh - 2 * var(--sc-space-md));
    padding: 0;
    border: var(--sc-size-hairline) solid var(--sc-panel-border);
    border-radius: var(--sc-panel-radius);
    background: var(--sc-panel-bg);
    color: var(--sc-text-primary);
    box-shadow: var(--sc-shadow-overlay);
    overflow-x: hidden; overflow-y: auto;
    overscroll-behavior: contain;
  }
  .sc-cmp[open] {
    transition: opacity var(--sc-duration-base) var(--sc-easing-out),
      translate var(--sc-duration-base) var(--sc-easing-out);
  }
  @starting-style {
    .sc-cmp[open] { opacity: 0; translate: 0 calc(var(--sc-space-3xs) * 3); }
  }
  .sc-cmp::backdrop {
    background: color-mix(in srgb, var(--sc-surface-ground) 85%, transparent);
  }
  .sc-cmp-box { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sc-space-md); padding: var(--sc-space-lg); }

  .sc-cmp-head { display: flex; align-items: center; justify-content: space-between; gap: var(--sc-space-md); }
  .sc-cmp-title {
    min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    font-size: var(--sc-font-size-title); font-weight: var(--sc-font-weight-bold);
    line-height: var(--sc-font-leading-snug);
  }
  .sc-cmp-x { width: var(--sc-size-control-md); padding: 0; flex: none; }

  .sc-cmp-facts {
    display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0;
    border-block: var(--sc-size-hairline) solid var(--sc-border-subtle);
  }
  .sc-cmp-facts > div { padding: var(--sc-space-sm) var(--sc-space-md); border-inline-start: var(--sc-size-hairline) solid var(--sc-border-subtle); }
  .sc-cmp-facts > div:first-child { border-inline-start: 0; padding-inline-start: 0; }
  .sc-cmp-facts dt { color: var(--sc-text-muted); }
  .sc-cmp-facts dd { margin: 0; }
  .sc-cmp-warn { color: var(--sc-text-warn); }

  .sc-cmp-actions { display: flex; flex-wrap: wrap; gap: var(--sc-space-sm); }

  @media (max-width: 559px) {
    .sc-cmp-box { padding: var(--sc-space-md); }
    .sc-cmp-facts { grid-template-columns: minmax(0, 1fr); }
    .sc-cmp-facts > div { border-inline-start: 0; padding-inline: 0; }
    .sc-cmp-facts > div + div { border-block-start: var(--sc-size-hairline) solid var(--sc-border-subtle); }
    .sc-cmp-actions :global(.sc-btn) { flex: 1 1 auto; }
  }
</style>
