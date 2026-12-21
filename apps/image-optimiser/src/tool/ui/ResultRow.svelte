<script lang="ts">
  // One line of the ledger: thumbnail and names, before, after, the verdict, and the row's own
  // Compare and Download. While the file is working a thin bar fills along the row's foot; when it
  // lands the bar settles to green and fades, leaving the hairline.
  import type { RowResult } from '../session.svelte';
  import Icon from './Icon.svelte';
  import Thumb from './Thumb.svelte';
  import FileName from './FileName.svelte';
  import { fmtBytes, fmtDims, rowState, verdict, failReason, savedPct } from './format';

  interface Props {
    index: number;
    item: { name: string; bytes: Uint8Array; size: number };
    result: RowResult | undefined;
    processing: boolean;
    onCompare: (i: number, opener: HTMLElement) => void;
    onDownload: (i: number) => void;
  }
  let { index, item, result, processing, onCompare, onDownload }: Props = $props();

  let kind = $derived(rowState(result, processing));
  let ready = $derived(!!result && result.status === 'ok' && !!result.outBytes);
  let pending = $derived(kind === 'waiting' || kind === 'working');
  let title = $derived(result && result.status === 'ok' && result.outName ? result.outName : item.name);
  let pct = $derived(result ? Math.abs(savedPct(result.origBytes, result.newBytes)) : 0);
  let word = $derived(verdict(result, processing));
  let meta = $derived.by(() => {
    if (!result) return item.name;
    if (result.status !== 'ok') return failReason(item.name, result);
    const resized = result.newDims[0] !== result.origDims[0] || result.newDims[1] !== result.origDims[1];
    return resized
      ? `${item.name}, ${fmtDims(result.origDims)} to ${fmtDims(result.newDims)}`
      : `${item.name}, ${fmtDims(result.origDims)}`;
  });
  let bar = $derived(kind === 'working' ? 'working' : pending || kind === 'error' ? 'off' : 'done');

  // A re-run (new goal, format or fine-tune value) clears the result: start a fresh bar so it
  // fills from empty again instead of shrinking back from full.
  let cycle = $state(0);
  let had = false;
  $effect.pre(() => {
    const has = !!result;
    if (had && !has) cycle++;
    had = has;
  });
</script>

<div class="sc-lrow" role="row" data-state={kind} style="--sc-row-i: {Math.min(index, 6)}">
  <div class="sc-file" role="cell">
    <Thumb name={item.name} bytes={item.bytes} out={result?.outBytes} outType={result?.outType} />
    <div class="sc-name">
      <span class="sc-name-out"><FileName name={title} /></span>
      <span class="sc-name-meta" class:sc-name-meta--error={kind === 'error'}>{meta}</span>
    </div>
  </div>
  <span class="sc-num sc-before sc-fig" role="cell">{fmtBytes(item.size)}</span>
  <span class="sc-num sc-after" role="cell">
    {#if result && result.status === 'ok'}
      <span
        class="sc-fig"
        class:sc-after--warn={kind === 'larger'}
        class:sc-after--plain={kind === 'kept' || kind === 'same'}
      >{fmtBytes(result.newBytes)}</span>
    {/if}
    <span class="sc-after-note">
      {#if pending}
        <span class="sc-badge sc-badge--pending">{word}</span>
      {:else if kind === 'ok'}
        <span class="sc-fig sc-ok">{pct}% smaller</span>
      {:else if kind === 'larger'}
        <span class="sc-fig sc-warn">{pct}% larger</span>
      {:else if kind === 'kept'}
        <span class="sc-muted">Kept as is</span>
      {:else if kind === 'same'}
        <span class="sc-muted">Same size</span>
      {:else}
        <span class="sc-error">{word}</span>
      {/if}
    </span>
  </span>
  <span class="sc-num sc-saved" role="cell">
    {#if kind === 'ok'}
      <span class="sc-badge sc-badge--ok">{word}</span>
    {:else if kind === 'larger'}
      <span class="sc-badge sc-badge--warn">{word}</span>
    {:else if kind === 'error'}
      <span class="sc-error sc-small">{word}</span>
    {:else}
      <span class="sc-badge sc-badge--pending">{word}</span>
    {/if}
  </span>
  <!-- Compact only: the figures as one sentence. Kept on one line of markup so no stray spaces
       sit between the parts. -->
  <span class="sc-figs" role="cell"><span class="sc-fig sc-before">{fmtBytes(item.size)}</span>{#if result && result.status === 'ok' && !result.kept}{' to '}<span class="sc-fig" class:sc-ok={kind === 'ok'} class:sc-warn={kind === 'larger'}>{fmtBytes(result.newBytes)}</span>{/if}{#if kind === 'ok'}{', '}<span class="sc-nw sc-ok">{pct}% smaller</span>{:else if kind === 'larger'}{', '}<span class="sc-nw sc-warn">{pct}% larger</span>{:else if kind === 'kept'}{', already small, kept as is'}{:else if kind === 'same'}{', same size'}{:else if kind === 'error'}{', '}<span class="sc-error">{word.toLowerCase()}</span>{:else}{' '}<span class="sc-badge sc-badge--pending">{word}</span>{/if}</span>
  <div class="sc-row-actions" role="cell">
    {#if kind !== 'error'}
    <button
      type="button"
      class="sc-btn sc-btn--secondary sc-btn--sm"
      aria-label="Compare {title}"
      disabled={!ready}
      onclick={(e) => onCompare(index, e.currentTarget)}
    ><Icon name="compare" /><span class="sc-btn-label">Compare</span></button>
    <button
      type="button"
      class="sc-btn sc-btn--secondary sc-btn--sm"
      aria-label="Download {title}"
      disabled={!ready}
      onclick={() => onDownload(index)}
    ><Icon name="down" /><span class="sc-btn-label">Download</span></button>
    {/if}
  </div>
  {#key cycle}
    <span class="sc-bar" data-bar={bar} aria-hidden="true"><i></i></span>
  {/key}
</div>

<style>
  .sc-lrow {
    grid-column: 1 / -1;
    display: grid; grid-template-columns: subgrid; align-items: center;
    padding-block: var(--sc-space-sm);
    border-block-start: var(--sc-size-hairline) solid var(--sc-ledger-rule);
    position: relative;
    /* A row arriving: a short rise and fade, staggered a little within a batch. */
    transition: opacity var(--sc-duration-base) var(--sc-easing-out),
      translate var(--sc-duration-base) var(--sc-easing-out);
    transition-delay: calc(var(--sc-duration-instant) * 0.5 * var(--sc-row-i, 0));
  }
  @starting-style {
    .sc-lrow { opacity: 0; translate: 0 calc(var(--sc-space-3xs) * 3); }
  }

  .sc-file { display: flex; align-items: center; gap: var(--sc-space-sm); min-width: 0; }
  .sc-name { display: flex; flex-direction: column; min-width: 0; }
  .sc-name-out, .sc-name-meta { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sc-name-out { font-weight: var(--sc-font-weight-semibold); }
  .sc-name-meta {
    color: var(--sc-text-muted);
    font-size: var(--sc-font-size-small);
    line-height: var(--sc-font-leading-compact);
    letter-spacing: var(--sc-font-tracking-small);
    font-variant-numeric: tabular-nums;
  }
  .sc-name-meta--error { color: var(--sc-text-error); white-space: normal; }

  .sc-num { text-align: end; font-variant-numeric: tabular-nums; }
  .sc-before { color: var(--sc-ledger-before); }
  .sc-after { color: var(--sc-ledger-after); display: flex; flex-direction: column; align-items: flex-end; }
  .sc-after--warn, .sc-warn { color: var(--sc-text-warn); }
  /* Green means saved: a file kept or left the same size is not. */
  .sc-after--plain { color: var(--sc-text-primary); }
  .sc-error { color: var(--sc-text-error); }
  .sc-after-note { display: none; font-size: var(--sc-font-size-small); line-height: var(--sc-font-leading-compact); }
  .sc-figs { display: none; }
  .sc-nw { white-space: nowrap; }

  .sc-row-actions { display: flex; gap: var(--sc-space-xs); justify-content: flex-end; }

  /* The working bar along the row's foot. It fills by scaleX, never by width. */
  .sc-bar {
    position: absolute; inset-inline: 0; inset-block-end: calc(-1 * var(--sc-size-hairline));
    height: var(--sc-progress-height);
    background: var(--sc-progress-track);
    border-radius: var(--sc-radius-pill);
    overflow: hidden;
    pointer-events: none;
  }
  .sc-bar i {
    display: block; width: 100%; height: 100%;
    background: var(--sc-progress-fill);
    transform-origin: left center;
    transform: scaleX(0);
  }
  .sc-bar[data-bar='off'] { display: none; }
  /* Working: fill most of the way on a long, slowing curve; the engine gives no per-file
     percentage, so the bar says "in progress" and only completes when the file lands. */
  .sc-bar[data-bar='working'] i {
    transform: scaleX(0.9);
    transition: transform calc(var(--sc-duration-count) * 8) var(--sc-easing-out);
  }
  @starting-style {
    .sc-bar[data-bar='working'] i { transform: scaleX(0); }
  }
  /* Done: complete, settle to green, then fade, leaving the row's hairline. */
  .sc-bar[data-bar='done'] {
    opacity: 0;
    transition: opacity var(--sc-duration-slow) var(--sc-easing-standard) calc(var(--sc-duration-slow) * 2);
  }
  .sc-bar[data-bar='done'] i {
    transform: scaleX(1);
    background: var(--sc-progress-fill-done);
    transition: transform var(--sc-duration-slow) var(--sc-easing-out),
      background-color var(--sc-duration-slow) var(--sc-easing-standard);
  }

  /* Medium: the saving moves under the After figure; actions become 44 px icon buttons. */
  @container sc-tool (max-width: 859px) {
    .sc-saved { display: none; }
    .sc-after-note { display: block; }
    .sc-row-actions :global(.sc-btn) {
      width: var(--sc-size-control-md); min-height: var(--sc-size-control-md); padding: 0;
    }
    .sc-row-actions :global(.sc-btn .sc-icon) { width: var(--sc-space-lg); height: var(--sc-space-lg); }
    .sc-btn-label {
      position: absolute; width: 1px; height: 1px; overflow: hidden;
      clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap;
    }
  }

  /* Compact: two lines. Thumbnail and name across the full width, then the figures as a sentence
     with the two icon buttons at its end. */
  @container sc-tool (max-width: 559px) {
    .sc-lrow {
      grid-template-columns: minmax(0, 1fr) auto;
      grid-template-areas: 'file file' 'figs actions';
      gap: var(--sc-space-xs) var(--sc-space-md);
      padding-block: var(--sc-space-md);
    }
    .sc-file { grid-area: file; }
    .sc-num { display: none; }
    .sc-figs {
      display: block; grid-area: figs; align-self: center;
      margin-inline-start: calc(var(--sc-size-control-lg) + var(--sc-space-sm));
      font-size: var(--sc-font-size-small);
      line-height: var(--sc-font-leading-compact);
    }
    .sc-row-actions { grid-area: actions; }
    .sc-name-meta { white-space: normal; overflow-wrap: anywhere; }
  }
</style>
