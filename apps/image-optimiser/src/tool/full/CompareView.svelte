<script lang="ts">
  // One finished image in the compare pane: the shared frame and divider, the facts row
  // (Dimensions, File size, the quality as far as it is known, This image only), and "Adjust
  // quality", which opens this image's own quality under the facts. Made afresh for each result
  // (the pane keys it), so a quality chosen against an old result can never be written over a
  // new one.
  import { untrack } from 'svelte';
  import type { Options, OptimiseResult } from '../../core/types';
  import type { RowResult } from '../session.svelte';
  import { createCompare, type CompareItem } from '../ui/compareModel.svelte';
  import CompareFrame from '../ui/CompareFrame.svelte';
  import CompareQuality from '../ui/CompareQuality.svelte';
  import Icon from '../ui/Icon.svelte';
  import { fmtBytes, fmtDims, qualityUsed } from '../ui/format';

  interface Props {
    item: CompareItem;
    result: RowResult;
    baseOpts: Partial<Options>;
    maxHeight: string;
    onApply: (r: OptimiseResult, quality: number) => void;
  }
  let { item, result, baseOpts, maxHeight, onApply }: Props = $props();

  const uid = $props.id();
  const model = createCompare(untrack(() => item), untrack(() => result), untrack(() => baseOpts));
  const row = untrack(() => result);
  const quality = qualityUsed(row, untrack(() => baseOpts.qualityFloor ?? 60));

  let adjusting = $state(false);
  let resized = $derived(row.newDims[0] !== row.origDims[0] || row.newDims[1] !== row.origDims[1]);
</script>

<CompareFrame {model} {maxHeight} />

<dl class="sc-facts">
  <div class="sc-fact">
    <dt class="sc-small">Dimensions</dt>
    <dd>
      <span class="sc-fig">{fmtDims(row.origDims)}</span>{#if resized}<span class="sc-fact-next"><span class="sc-muted">to</span>{" "}<span class="sc-fig">{fmtDims(model.shown.newDims)}</span></span>{/if}
    </dd>
  </div>
  <div class="sc-fact">
    <dt class="sc-small">File size</dt>
    <dd>
      <span class="sc-fig">{fmtBytes(item.size)}</span> to
      <span class="sc-fig" class:sc-ok={!model.larger} class:sc-fact-warn={model.larger}>{fmtBytes(model.shown.newBytes)}</span>
    </dd>
  </div>
  <div class="sc-fact">
    <dt class="sc-small">{quality.term}</dt>
    <dd>{quality.value}</dd>
  </div>
  <div class="sc-fact">
    <dt class="sc-small">This image only</dt>
    <dd>
      <button
        type="button"
        class="sc-quiet sc-adjust-toggle"
        aria-expanded={adjusting}
        aria-controls="{uid}-adjust"
        onclick={() => (adjusting = !adjusting)}
      >Adjust quality<Icon name="chevron" class="sc-chevron" /></button>
    </dd>
  </div>
</dl>

<div class="sc-adjust" id="{uid}-adjust" hidden={!adjusting}>
  <CompareQuality
    {model}
    hintId="{uid}-hint"
    pngHint="PNG keeps every pixel, so it has no quality setting. To make this image smaller, choose WebP or JPG under Format and quality."
  />
  {#if !model.lossless}
    <div class="sc-adjust-actions">
      <button
        type="button"
        class="sc-btn sc-btn--primary"
        disabled={!model.tweaked || model.busy}
        aria-describedby="{uid}-hint"
        onclick={() => model.tweaked && onApply(model.tweaked, model.quality)}
      >Use this quality</button>
      <button type="button" class="sc-btn sc-btn--secondary" disabled={!model.tweaked && !model.busy} onclick={model.reset}>Reset</button>
    </div>
  {/if}
</div>

<style>
  .sc-facts {
    display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 0;
    border-block: var(--sc-size-hairline) solid var(--sc-border-subtle);
  }
  .sc-fact {
    padding: var(--sc-space-sm) var(--sc-space-md);
    border-inline-start: var(--sc-size-hairline) solid var(--sc-border-subtle);
    min-width: 0;
  }
  .sc-fact:first-child { border-inline-start: 0; padding-inline-start: 0; }
  .sc-fact dt { color: var(--sc-text-muted); }
  .sc-fact dd { margin: 0; text-wrap: pretty; }
  .sc-fact-next { display: block; }
  .sc-fact-warn { color: var(--sc-text-warn); }
  .sc-adjust-toggle { white-space: nowrap; }
  .sc-adjust-toggle :global(.sc-chevron) { transition: rotate var(--sc-duration-fast) var(--sc-easing-standard); }
  .sc-adjust-toggle[aria-expanded='true'] :global(.sc-chevron) { rotate: 180deg; }

  .sc-adjust { display: grid; gap: var(--sc-space-md); max-width: calc(var(--sc-space-3xl) * 9); }
  .sc-adjust[hidden] { display: none; }
  .sc-adjust-actions { display: flex; flex-wrap: wrap; gap: var(--sc-space-sm); }

  @container sc-tool (max-width: 559px) {
    .sc-facts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .sc-fact { padding-inline: var(--sc-space-sm); }
    .sc-fact:nth-child(3) { border-inline-start: 0; padding-inline-start: 0; }
    .sc-fact:nth-child(n + 3) { border-block-start: var(--sc-size-hairline) solid var(--sc-border-subtle); }
  }
</style>
