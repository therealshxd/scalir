<script lang="ts">
  // The before and after picture with its divider: the original on the left of the divider, the
  // output on the right. The round handle on the divider is the control: a slider you can drag,
  // Tab to and move with the arrow keys (5), Page Up and Page Down (10), Home and End. A press or
  // tap anywhere on the picture moves the divider there, so one pointer never has to drag
  // (WCAG 2.5.7). Shared by the embed's compare dialog and the full app's compare pane.
  import Icon from './Icon.svelte';
  import { fmtBytes } from './format';
  import type { CompareModel } from './compareModel.svelte';

  // maxHeight: the tallest the frame may be, as a CSS length (the frame keeps the image's shape).
  let { model, maxHeight = '48dvh' }: { model: CompareModel; maxHeight?: string } = $props();

  let divider = $state(50);
  let frame: HTMLDivElement;

  let afterTag = $derived(model.busy ? 'Working…' : `${model.fmtLabel}, ${fmtBytes(model.shown.newBytes)}`);

  // A mouse or pen moves the divider from the press. A finger moves it once it slides sideways, or
  // on a tap, so a swipe up or down that starts on the picture scrolls the page instead (the
  // browser cancels the pointer when it takes the swipe). A press on the handle itself grabs it
  // where it is, so the divider does not jump to the pointer.
  let handle: HTMLSpanElement;
  let dragging = false;
  let moved = false;
  let grabbed = false;
  let grabOffset = 0;
  function moveTo(clientX: number) {
    const r = frame.getBoundingClientRect();
    if (r.width > 0) divider = Math.round(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  }
  function onDown(e: PointerEvent) {
    dragging = true;
    moved = false;
    grabbed = handle.contains(e.target as Node);
    const r = frame.getBoundingClientRect();
    grabOffset = grabbed ? e.clientX - (r.left + (r.width * divider) / 100) : 0;
    frame.setPointerCapture(e.pointerId);
    if (e.pointerType !== 'touch' && !grabbed) moveTo(e.clientX);
  }
  function onMove(e: PointerEvent) { if (dragging) { moved = true; moveTo(e.clientX - grabOffset); } }
  function onUp(e: PointerEvent) {
    if (dragging && !moved && !grabbed && e.pointerType === 'touch') moveTo(e.clientX);
    dragging = false;
  }
  function onCancel() { dragging = false; }

  const STEP = 5;
  const PAGE = 10;
  function onKey(e: KeyboardEvent) {
    const to =
      e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? divider - STEP
      : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? divider + STEP
      : e.key === 'PageDown' ? divider - PAGE
      : e.key === 'PageUp' ? divider + PAGE
      : e.key === 'Home' ? 0
      : e.key === 'End' ? 100
      : null;
    if (to === null) return;
    e.preventDefault();
    divider = Math.max(0, Math.min(100, to));
  }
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
  <span class="sc-cmp-divider" style="left: {divider}%" aria-hidden="true"></span>
  <!-- The handle follows the divider but stays whole inside the frame at the far ends, so its
       focus ring is never clipped. -->
  <span
    class="sc-cmp-handle"
    bind:this={handle}
    style="--sc-cmp-at: {divider}%"
    role="slider"
    tabindex="0"
    aria-label="Before and after divider"
    aria-orientation="horizontal"
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow={divider}
    aria-valuetext="Showing {divider}% original"
    onkeydown={onKey}
  ><Icon name="handle" /></span>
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
    /* 40 px drawn; its reach (::before) is 44 px. The clamp keeps the handle and its focus ring
       inside the frame when the divider sits at an edge. */
    --sc-cmp-handle: calc(var(--sc-space-xl) + var(--sc-space-xs));
    --sc-cmp-edge: calc(var(--sc-cmp-handle) / 2 + var(--sc-focus-width) + var(--sc-focus-offset));
    position: absolute; top: 50%;
    left: clamp(var(--sc-cmp-edge), var(--sc-cmp-at), calc(100% - var(--sc-cmp-edge)));
    translate: -50% -50%;
    display: grid; place-items: center;
    width: var(--sc-cmp-handle); height: var(--sc-cmp-handle);
    border-radius: var(--sc-radius-pill);
    background: var(--sc-compare-handle); color: var(--sc-compare-handle-icon);
    box-shadow: var(--sc-shadow-overlay);
  }
  .sc-cmp-handle::before {
    content: ''; position: absolute;
    inset: calc((var(--sc-cmp-handle) - var(--sc-size-control-md)) / 2);
    border-radius: inherit;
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
</style>
