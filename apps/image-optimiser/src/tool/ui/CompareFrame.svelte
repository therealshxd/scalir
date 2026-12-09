<script lang="ts">
  // The before and after picture with its divider: the original on the left of the divider, the
  // output on the right. The divider moves by pointer anywhere on the frame or by the range input
  // under it ("Move the before and after divider"). Shared by the embed's compare dialog and the
  // full app's compare pane.
  import Icon from './Icon.svelte';
  import { fmtBytes } from './format';
  import type { CompareModel } from './compare.svelte';

  // maxHeight: the tallest the frame may be, as a CSS length (the frame keeps the image's shape).
  let { model, maxHeight = '48dvh' }: { model: CompareModel; maxHeight?: string } = $props();

  const uid = $props.id();

  let divider = $state(50);
  let frame: HTMLDivElement;

  let afterTag = $derived(model.busy ? 'Working…' : `${model.fmtLabel}, ${fmtBytes(model.shown.newBytes)}`);

  // A mouse or pen moves the divider from the press. A finger moves it once it slides sideways, or
  // on a tap, so a swipe up or down that starts on the picture scrolls the page instead (the
  // browser cancels the pointer when it takes the swipe).
  let dragging = false;
  let moved = false;
  function moveTo(clientX: number) {
    const r = frame.getBoundingClientRect();
    if (r.width > 0) divider = Math.round(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  }
  function onDown(e: PointerEvent) {
    dragging = true;
    moved = false;
    frame.setPointerCapture(e.pointerId);
    if (e.pointerType !== 'touch') moveTo(e.clientX);
  }
  function onMove(e: PointerEvent) { if (dragging) { moved = true; moveTo(e.clientX); } }
  function onUp(e: PointerEvent) {
    if (dragging && !moved && e.pointerType === 'touch') moveTo(e.clientX);
    dragging = false;
  }
  function onCancel() { dragging = false; }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="sc-cmp-frame"
  style="--sc-cmp-ratio: {model.ratio}; --sc-cmp-max-h: {maxHeight}"
  bind:this={frame}
  onpointerdown={onDown}
  onpointermove={onMove}
  onpointerup={onUp}
  onpointercancel={onCancel}
>
  {#if model.beforeUrl}
    <img class="sc-cmp-img" src={model.beforeUrl} alt="Original: {model.item.name}" draggable="false" />
  {/if}
  {#if model.afterUrl}
    <img
      class="sc-cmp-img sc-cmp-after"
      src={model.afterUrl}
      alt="Optimised: {model.shown.outName}"
      draggable="false"
      style="clip-path: inset(0 0 0 {divider}%)"
    />
  {/if}
  <span class="sc-cmp-tag sc-cmp-tag--before">Original, {fmtBytes(model.item.size)}</span>
  <span class="sc-cmp-tag sc-cmp-tag--after" class:sc-cmp-tag--warn={model.larger}>{afterTag}</span>
  <span class="sc-cmp-divider" style="left: {divider}%" aria-hidden="true">
    <span class="sc-cmp-handle"><Icon name="handle" /></span>
  </span>
</div>

<div class="sc-cmp-range">
  <label for="{uid}-divider" class="sc-cmp-range-label">Move the before and after divider</label>
  <div class="sc-cmp-range-row">
    <span aria-hidden="true">Before</span>
    <input id="{uid}-divider" type="range" min="0" max="100" step="1" bind:value={divider} />
    <span aria-hidden="true">After</span>
  </div>
</div>

<style>
  .sc-cmp-frame {
    position: relative; overflow: hidden;
    aspect-ratio: var(--sc-cmp-ratio);
    width: min(100%, calc(var(--sc-cmp-max-h) * var(--sc-cmp-ratio)));
    margin-inline: auto;
    border-radius: var(--sc-compare-frame-radius);
    background: repeating-conic-gradient(var(--sc-media-checker-a) 0 25%, var(--sc-media-checker-b) 0 50%)
      0 0 / var(--sc-space-sm) var(--sc-space-sm);
    /* A sideways drag moves the divider; an up or down swipe still scrolls the page (the
       browser then cancels the pointer, which ends the drag). */
    touch-action: pan-y; user-select: none; cursor: ew-resize;
  }
  .sc-cmp-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
  .sc-cmp-divider {
    position: absolute; inset-block: 0; width: var(--sc-focus-width);
    margin-inline-start: calc(-0.5 * var(--sc-focus-width));
    background: var(--sc-compare-divider);
    pointer-events: none;
  }
  .sc-cmp-handle {
    position: absolute; top: 50%; left: 50%; translate: -50% -50%;
    display: grid; place-items: center;
    width: calc(var(--sc-space-xl) + var(--sc-space-xs)); height: calc(var(--sc-space-xl) + var(--sc-space-xs));
    border-radius: var(--sc-radius-pill);
    background: var(--sc-compare-handle); color: var(--sc-compare-handle-icon);
    box-shadow: var(--sc-shadow-overlay);
  }
  .sc-cmp-tag {
    position: absolute; top: var(--sc-space-sm);
    padding: var(--sc-space-2xs) var(--sc-space-xs);
    border-radius: var(--sc-radius-sm);
    background: var(--sc-compare-label-bg); color: var(--sc-compare-label-text);
    font-size: var(--sc-font-size-small); font-weight: var(--sc-font-weight-semibold);
    line-height: var(--sc-font-leading-compact);
    font-variant-numeric: tabular-nums; pointer-events: none;
  }
  .sc-cmp-tag--before { left: var(--sc-space-sm); }
  .sc-cmp-tag--after { right: var(--sc-space-sm); color: var(--sc-compare-label-after); }
  .sc-cmp-tag--after.sc-cmp-tag--warn { color: var(--sc-text-warn); }

  .sc-cmp-range { display: grid; gap: var(--sc-space-2xs); }
  /* A caption under the picture, quieter than the facts below it. */
  .sc-cmp-range-label {
    color: var(--sc-text-muted);
    font-size: var(--sc-font-size-small);
    line-height: var(--sc-font-leading-compact);
    letter-spacing: var(--sc-font-tracking-small);
  }
  .sc-cmp-range-row { display: flex; align-items: center; gap: var(--sc-space-sm); color: var(--sc-text-muted); }
  .sc-cmp-range-row input {
    flex: 1; min-width: 0; height: var(--sc-size-control-md); margin: 0;
    accent-color: var(--sc-action-primary);
  }
</style>
