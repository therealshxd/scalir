<script lang="ts">
  // Before and after for one image, with this image's own quality. A native <dialog> opened with
  // showModal(): the rest of the page is inert while it is open (focus cannot leave it, nothing
  // behind it can be pressed), Escape closes it, and it sits in the top layer above the page.
  // The original is on the left of the divider and the output on the right; the divider moves by
  // pointer anywhere on the frame or by the range input under it. Built from tokens so the full
  // app's compare pane can share its parts. Replaces src/lib/Compare.svelte in the tool; that one
  // stays as it is for the old site.
  import { untrack } from 'svelte';
  import type { Options, OptimiseResult } from '../../core/types';
  import { detectFormat, fmtFromMime } from '../../core/rules';
  import { WorkerPool } from '../../lib/workerPool';
  import Icon from './Icon.svelte';
  import { fmtBytes, fmtDims } from './format';

  interface Props {
    item: { name: string; bytes: Uint8Array; size: number };
    result: OptimiseResult;                // the row's current result (the starting "after")
    baseOpts: Partial<Options>;            // the run's options, for re-encoding at a set quality
    onApply: (r: OptimiseResult, quality: number) => void;
    onClose: () => void;
  }
  let { item, result, baseOpts, onApply, onClose }: Props = $props();

  const uid = $props.id();

  const SHOWABLE: Record<string, string> = {
    jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif',
    gif: 'image/gif', bmp: 'image/bmp',
  };
  const FORMAT_LABEL: Record<string, string> = { jpeg: 'JPG', png: 'PNG', webp: 'WebP', avif: 'AVIF' };

  // The row's result, fixed when the dialog opens; a quality change makes `tweaked`.
  const baseline = untrack(() => result);
  let tweaked = $state<OptimiseResult | null>(null);
  let shown = $derived(tweaked ?? baseline);
  // Green means saved; an output bigger than the original reads amber.
  let larger = $derived(shown.newBytes > item.size);
  // Re-encode in the output's own format so only quality changes, never the format.
  const fmt = fmtFromMime(baseline.outType);
  const fmtLabel = FORMAT_LABEL[fmt] ?? fmt.toUpperCase();
  const lossless = fmt === 'png';

  const [ow, oh] = baseline.origDims;
  const ratio = ow > 0 && oh > 0 ? ow / oh : 4 / 3;

  let divider = $state(50);
  let quality = $state(80);
  let qualityText = $state('80');
  let busy = $state(false);
  let beforeUrl = $state('');
  let afterUrl = $state('');
  let failed = $state(false);

  let dialog: HTMLDialogElement;
  let frame: HTMLDivElement;
  let pool: WorkerPool | null = null;

  // Open as a modal on mount; close on unmount (the browser then returns focus to the opener).
  $effect(() => {
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  });

  // The "before": the original bytes when the browser can show them, otherwise (HEIC, TIFF) a
  // preview decoded by a worker. The same worker re-encodes for the quality control.
  $effect(() => {
    const p = new WorkerPool(1);
    pool = p;
    let cancelled = false;
    let url = '';
    const inFmt = detectFormat(item.name, item.bytes);
    const mime = inFmt ? SHOWABLE[inFmt] : undefined;
    (async () => {
      if (mime) {
        url = URL.createObjectURL(new Blob([item.bytes as BlobPart], { type: mime }));
      } else {
        const r = await p.submit({ name: item.name, bytes: item.bytes, opts: {}, mode: 'preview' });
        if (cancelled || !r?.outBytes) return;
        url = URL.createObjectURL(new Blob([r.outBytes as BlobPart], { type: 'image/png' }));
      }
      if (!cancelled) beforeUrl = url;
    })();
    return () => {
      cancelled = true;
      p.terminate();
      pool = null;
      if (url) URL.revokeObjectURL(url);
    };
  });

  // The "after" follows whichever result is shown.
  $effect(() => {
    const r = shown;
    if (!r.outBytes) { afterUrl = ''; return; }
    const u = URL.createObjectURL(new Blob([r.outBytes as BlobPart], { type: r.outType }));
    afterUrl = u;
    return () => URL.revokeObjectURL(u);
  });

  // ---- Quality: debounced, newest wins ----
  let seq = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function setQuality(v: number) {
    if (!Number.isFinite(v)) return;
    quality = Math.min(100, Math.max(1, Math.round(v)));
    clearTimeout(timer);
    timer = setTimeout(reencode, 200);
  }
  function onQualityText(e: Event) {
    qualityText = (e.currentTarget as HTMLInputElement).value;
    const n = Number(qualityText);
    if (qualityText.trim() !== '' && n >= 1 && n <= 100) setQuality(n);
  }
  function onQualityBlur() { qualityText = String(quality); }
  async function reencode() {
    if (lossless || !pool) return;
    const mine = ++seq;
    busy = true;
    failed = false;
    const r = await pool.submit({
      name: item.name, bytes: item.bytes,
      opts: { ...baseOpts, fixedQuality: quality, outputFormat: fmt },
    });
    if (mine !== seq) return;
    busy = false;
    if (r && r.status === 'ok') tweaked = r;
    else if (r) failed = true;
  }
  function reset() {
    clearTimeout(timer);
    seq++;
    busy = false;
    failed = false;
    tweaked = null;
    quality = 80;
    qualityText = '80';
  }
  $effect(() => () => clearTimeout(timer));

  // ---- Divider by pointer: anywhere on the frame ----
  let dragging = false;
  function moveTo(clientX: number) {
    const r = frame.getBoundingClientRect();
    if (r.width > 0) divider = Math.round(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  }
  function onDown(e: PointerEvent) {
    dragging = true;
    frame.setPointerCapture(e.pointerId);
    moveTo(e.clientX);
  }
  function onMove(e: PointerEvent) { if (dragging) moveTo(e.clientX); }
  function onUp() { dragging = false; }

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

    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="sc-cmp-frame"
      style="--sc-cmp-ratio: {ratio}"
      bind:this={frame}
      onpointerdown={onDown}
      onpointermove={onMove}
      onpointerup={onUp}
      onpointercancel={onUp}
    >
      {#if beforeUrl}
        <img class="sc-cmp-img" src={beforeUrl} alt="Original: {item.name}" draggable="false" />
      {/if}
      {#if afterUrl}
        <img
          class="sc-cmp-img sc-cmp-after"
          src={afterUrl}
          alt="Optimised: {shown.outName}"
          draggable="false"
          style="clip-path: inset(0 0 0 {divider}%)"
        />
      {/if}
      <span class="sc-cmp-tag sc-cmp-tag--before">Original, {fmtBytes(item.size)}</span>
      <span class="sc-cmp-tag sc-cmp-tag--after" class:sc-cmp-warn={larger}>{busy ? 'Working…' : `${fmtLabel}, ${fmtBytes(shown.newBytes)}`}</span>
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

    <dl class="sc-cmp-facts">
      <div><dt>Original</dt><dd class="sc-fig">{fmtBytes(item.size)}, {fmtDims(baseline.origDims)}</dd></div>
      <div><dt>Optimised</dt><dd class="sc-fig" class:sc-ok={!larger} class:sc-cmp-warn={larger}>{fmtBytes(shown.newBytes)}, {fmtDims(shown.newDims)}</dd></div>
      <div><dt>Format</dt><dd>{fmtLabel}</dd></div>
    </dl>

    <div class="sc-cmp-quality">
      {#if lossless}
        <p>PNG keeps every pixel, so it has no quality setting. To make this image smaller, close this and choose WebP or JPG in the Save as row.</p>
      {:else}
        <span class="sc-cmp-qlabel" id="{uid}-q">Quality for this image</span>
        <div class="sc-cmp-qrow">
          <input
            type="range" min="1" max="100" step="1"
            aria-labelledby="{uid}-q"
            value={quality}
            oninput={(e) => { setQuality(Number(e.currentTarget.value)); qualityText = String(quality); }}
          />
          <input
            class="sc-cmp-num"
            type="number" inputmode="numeric" min="1" max="100" step="1"
            aria-label="Quality for this image, 1 to 100"
            value={qualityText}
            oninput={onQualityText}
            onblur={onQualityBlur}
          />
        </div>
        <p class="sc-cmp-hint" id="{uid}-hint">
          Saves this image once at the quality you set, without the size limit. The others stay as they are.
        </p>
        {#if failed}<p class="sc-cmp-error">Could not save this image at that quality. Try a different number.</p>{/if}
      {/if}
    </div>

    <div class="sc-cmp-actions">
      {#if !lossless}
      <button
        type="button"
        class="sc-btn sc-btn--primary"
        disabled={!tweaked || busy}
        aria-describedby={lossless ? undefined : `${uid}-hint`}
        onclick={() => tweaked && onApply(tweaked, quality)}
      >Use this quality</button>
      <button type="button" class="sc-btn sc-btn--secondary" disabled={!tweaked && !busy} onclick={reset}>Reset</button>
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

  .sc-cmp-frame {
    position: relative; overflow: hidden;
    aspect-ratio: var(--sc-cmp-ratio);
    width: min(100%, calc(48dvh * var(--sc-cmp-ratio)));
    margin-inline: auto;
    border-radius: var(--sc-compare-frame-radius);
    background: repeating-conic-gradient(var(--sc-media-checker-a) 0 25%, var(--sc-media-checker-b) 0 50%)
      0 0 / var(--sc-space-sm) var(--sc-space-sm);
    touch-action: none; user-select: none; cursor: ew-resize;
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
  .sc-cmp-tag.sc-cmp-warn, .sc-cmp-warn { color: var(--sc-text-warn); }

  .sc-cmp-range { display: grid; gap: var(--sc-space-2xs); }
  .sc-cmp-range-label, .sc-cmp-qlabel { font-weight: var(--sc-font-weight-semibold); }
  .sc-cmp-range-row, .sc-cmp-qrow { display: flex; align-items: center; gap: var(--sc-space-sm); color: var(--sc-text-muted); }
  .sc-cmp-range-row input, .sc-cmp-qrow input[type='range'] {
    flex: 1; min-width: 0; height: var(--sc-size-control-md); margin: 0;
    accent-color: var(--sc-action-primary);
  }

  .sc-cmp-facts {
    display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0;
    border-block: var(--sc-size-hairline) solid var(--sc-border-subtle);
  }
  .sc-cmp-facts > div { padding: var(--sc-space-sm) var(--sc-space-md); border-inline-start: var(--sc-size-hairline) solid var(--sc-border-subtle); }
  .sc-cmp-facts > div:first-child { border-inline-start: 0; padding-inline-start: 0; }
  .sc-cmp-facts dt { color: var(--sc-text-muted); }
  .sc-cmp-facts dd { margin: 0; }

  .sc-cmp-quality { display: grid; gap: var(--sc-space-xs); }
  .sc-cmp-num {
    width: calc(5ch + 2 * var(--sc-space-sm)); min-height: var(--sc-input-height);
    padding: 0 var(--sc-space-sm); border-radius: var(--sc-input-radius);
    background: var(--sc-input-bg); border: var(--sc-size-hairline) solid var(--sc-input-border);
    color: var(--sc-input-text); text-align: end;
    font-variant-numeric: tabular-nums; font-weight: var(--sc-font-weight-semibold);
    appearance: textfield; -moz-appearance: textfield;
  }
  .sc-cmp-num::-webkit-inner-spin-button, .sc-cmp-num::-webkit-outer-spin-button { -webkit-appearance: none; appearance: none; margin: 0; }
  .sc-cmp-hint { color: var(--sc-text-muted); text-wrap: pretty; }
  .sc-cmp-error { color: var(--sc-text-error); }
  .sc-cmp-quality > p:only-child { color: var(--sc-text-primary); text-wrap: pretty; }

  .sc-cmp-actions { display: flex; flex-wrap: wrap; gap: var(--sc-space-sm); }

  @media (max-width: 559px) {
    .sc-cmp-box { padding: var(--sc-space-md); }
    .sc-cmp-facts { grid-template-columns: minmax(0, 1fr); }
    .sc-cmp-facts > div { border-inline-start: 0; padding-inline: 0; }
    .sc-cmp-facts > div + div { border-block-start: var(--sc-size-hairline) solid var(--sc-border-subtle); }
    .sc-cmp-actions :global(.sc-btn) { flex: 1 1 auto; }
  }
</style>
