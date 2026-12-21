<script lang="ts">
  // "Quality for this image": a range and a number kept in step, the line saying what it does,
  // and an error if the re-encode failed. A PNG output has no quality, so it says what to do
  // instead (pngHint). Shared by the embed's compare dialog and the full app's compare pane; the
  // buttons that use or reset the quality stay with each of them.
  import { untrack } from 'svelte';
  import type { CompareModel } from './compareModel.svelte';

  interface Props {
    model: CompareModel;
    hintId: string;      // the hint's id, so the parent's "Use this quality" can point at it
    pngHint: string;     // what to do when the output is PNG
  }
  let { model, hintId, pngHint }: Props = $props();

  const uid = $props.id();

  // What the visitor typed; follows the model when the quality changes elsewhere (the range,
  // Reset) and goes back to the value in use when they leave the field.
  let text = $state(untrack(() => String(model.quality)));
  $effect(() => {
    const q = model.quality;
    untrack(() => { if (Number(text) !== q) text = String(q); });
  });

  function onText(e: Event) {
    text = (e.currentTarget as HTMLInputElement).value;
    const n = Number(text);
    if (text.trim() !== '' && n >= 1 && n <= 100) model.setQuality(n);
  }
</script>

<div class="sc-cmp-quality">
  {#if model.lossless}
    <p class="sc-cmp-png">{pngHint}</p>
  {:else}
    <span class="sc-cmp-qlabel" id="{uid}-q">Quality for this image</span>
    <div class="sc-cmp-qrow">
      <input
        type="range" min="1" max="100" step="1"
        aria-labelledby="{uid}-q"
        value={model.quality}
        oninput={(e) => { model.setQuality(Number(e.currentTarget.value)); text = String(model.quality); }}
      />
      <input
        class="sc-cmp-num"
        type="number" inputmode="numeric" min="1" max="100" step="1"
        aria-label="Quality for this image, 1 to 100"
        value={text}
        oninput={onText}
        onblur={() => (text = String(model.quality))}
      />
    </div>
    <p class="sc-cmp-hint" id={hintId}>
      Saves this image once at the quality you set, without the size limit. The others stay as they are.
    </p>
    {#if model.failed}<p class="sc-cmp-error">Could not save this image at that quality. Try a different number.</p>{/if}
  {/if}
</div>

<style>
  .sc-cmp-quality { display: grid; gap: var(--sc-space-xs); }
  .sc-cmp-qlabel { font-weight: var(--sc-font-weight-semibold); }
  .sc-cmp-qrow { display: flex; align-items: center; gap: var(--sc-space-sm); color: var(--sc-text-muted); }
  .sc-cmp-qrow input[type='range'] {
    flex: 1; min-width: 0; height: var(--sc-size-control-md); margin: 0;
    accent-color: var(--sc-action-primary);
  }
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
  .sc-cmp-png { color: var(--sc-text-primary); text-wrap: pretty; }
</style>
