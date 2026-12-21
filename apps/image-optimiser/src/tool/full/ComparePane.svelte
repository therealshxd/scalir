<script lang="ts">
  // The centre pane. With no files, it holds the drop zone (Choose files, Choose folder, Try with
  // sample photos). With files, it shows the selected one: before and after with the divider,
  // the facts and this image's own quality once it is done, or what is happening to it until
  // then. Notices sit at its top, where the visitor is looking.
  import type { Snippet } from 'svelte';
  import type { Options, OptimiseResult } from '../../core/types';
  import { resultKey, type RowResult } from '../session.svelte';
  import DropZone from '../ui/DropZone.svelte';
  import Icon from '../ui/Icon.svelte';
  import FileName from '../ui/FileName.svelte';
  import CompareView from './CompareView.svelte';
  import { failReason, rowState } from '../ui/format';

  interface Props {
    item: { name: string; bytes: Uint8Array; size: number } | undefined;
    result: RowResult | undefined;
    index: number;
    count: number;
    processing: boolean;
    baseOpts: Partial<Options>;
    notice: Snippet;
    // Empty state
    dragging: boolean;
    canPickFolder: boolean;
    loadingSamples: boolean;
    onChooseFiles: () => void;
    onChooseFolder: () => void;
    onSamples: () => void;
    // A finished image
    onApply: (i: number, r: OptimiseResult, quality: number) => void;
    onDownload: (i: number) => void;
    heading?: HTMLElement;              // bound: focused after a per-image quality is applied
  }
  let {
    item, result, index, count, processing, baseOpts, notice,
    dragging, canPickFolder, loadingSamples, onChooseFiles, onChooseFolder, onSamples,
    onApply, onDownload, heading = $bindable(),
  }: Props = $props();

  const uid = $props.id();

  let ready = $derived(!!result && result.status === 'ok' && !!result.outBytes);
  let kind = $derived(rowState(result, processing));
  let title = $derived(item ? (ready && result!.outName ? result!.outName : item.name) : 'Add images');

  // One key per result: a new run (even one that keeps the same original) or an applied quality
  // makes a new view; a name change does not.
  let viewKey = $derived(`${index}:${resultKey(result)}`);

  // Three panes: the frame fits under the bar, the pane header and the facts.
  // Narrower: the page scrolls, so the frame may take most of the window.
  const maxHeight = 'max(calc(var(--sc-space-3xl) * 4), calc(100dvh - var(--sc-space-3xl) * 6))';
</script>

<section class="sc-pane sc-pane--compare" aria-labelledby="{uid}-h">
  <div class="sc-pane-head">
    <h2 id="{uid}-h" class="sc-cmp-name" tabindex="-1" bind:this={heading}><FileName name={title} /></h2>
    {#if item}
      <span class="sc-small sc-muted sc-fig sc-cmp-pos">{index + 1} of {count}</span>
      {#if ready}
        <button type="button" class="sc-quiet sc-cmp-dl" onclick={() => onDownload(index)}>
          <Icon name="down" />Download<span class="sc-vh">{" "}{result!.outName}</span>
        </button>
      {/if}
    {/if}
  </div>

  <div class="sc-pane-body sc-cmp-body" class:sc-cmp-body--empty={!item}>
    {@render notice()}
    {#if !item}
      <DropZone {dragging} {canPickFolder} {loadingSamples} {onChooseFiles} {onChooseFolder} {onSamples} level={3} where="in this window" />
    {:else if ready}
      {#key viewKey}
        <CompareView
          {item}
          result={result!}
          {baseOpts}
          {maxHeight}
          onApply={(r, q) => onApply(index, r, q)}
        />
      {/key}
    {:else}
      <div class="sc-cmp-wait" data-state={kind}>
        {#if kind === 'error'}
          <Icon name="alert" class="sc-cmp-fail-icon" />
          <p class="sc-cmp-fail-h">{item.name} could not be optimised</p>
          <p class="sc-cmp-fail">{failReason(item.name, result!)}</p>
        {:else}
          <p>{kind === 'working' ? 'Working on this image, on your device.' : 'Waiting to start.'}</p>
          <p class="sc-small sc-muted">The before and after shows here when it is done.</p>
        {/if}
      </div>
    {/if}
  </div>
</section>

<style>
  .sc-cmp-name { display: block; flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sc-cmp-name:focus { outline: none; }
  .sc-cmp-name:focus-visible { outline: var(--sc-focus-width) solid var(--sc-focus-ring); }
  .sc-cmp-pos { flex: none; }
  .sc-cmp-dl { flex: none; } /* the quiet button's 44 px: it fits the 48 px pane header */

  .sc-cmp-body { display: grid; gap: var(--sc-space-md); padding: var(--sc-space-md) var(--sc-space-lg) var(--sc-space-lg); }

  .sc-cmp-wait {
    display: grid; place-content: center; gap: var(--sc-space-2xs); text-align: center;
    aspect-ratio: 3 / 2; max-height: calc(var(--sc-space-3xl) * 7);
    padding: var(--sc-space-lg);
    border-radius: var(--sc-compare-frame-radius);
    background: var(--sc-surface-sunken);
  }
  .sc-cmp-fail { color: var(--sc-text-error); text-wrap: pretty; max-width: 40ch; margin-inline: auto; }
  .sc-cmp-fail-h { font-weight: var(--sc-font-weight-semibold); overflow-wrap: anywhere; }
  .sc-cmp-wait :global(.sc-cmp-fail-icon) { width: var(--sc-space-xl); height: var(--sc-space-xl); margin-inline: auto; color: var(--sc-state-error); }

  /* Nothing added yet: the drop zone is the pane, so the target is as large as it can be. */
  @media (min-width: 720px) {
    .sc-cmp-body--empty { display: flex; flex-direction: column; min-height: calc(100dvh - var(--sc-space-3xl) * 3); }
    @media (max-width: 1119px) { .sc-cmp-body--empty { min-height: calc(100dvh - var(--sc-space-3xl) * 4); } }
    .sc-cmp-body--empty :global(.sc-drop) { flex: 1 1 auto; justify-content: center; }
  }

  @media (max-width: 719px) {
    .sc-cmp-body { padding: var(--sc-space-md); }
  }
</style>
