<script lang="ts">
  // Fine-tune: four sentences with the numbers in them. Each sentence is its input's label. A
  // value that cannot be used (empty, 0, negative) is shown as typed with a line saying what to
  // type; the last valid value stays in use, so no run starts with it.
  import { untrack } from 'svelte';
  import { QUALITY_FLOOR, qualityLevelOf, type QualityLevel } from '../../core/goals';
  import { makeOutName } from '../../core/naming';
  import { extForFmt } from '../../core/rules';
  import type { UiOpts } from '../../lib/persist';

  let { opts, onChange }: { opts: UiOpts; onChange: (patch: Partial<UiOpts>) => void } = $props();

  const uid = $props.id();

  const LEVELS: readonly { id: QualityLevel; label: string }[] = [
    { id: 'good', label: 'Good' },
    { id: 'better', label: 'Better' },
    { id: 'best', label: 'Best' },
  ];

  const mbText = (n: number) => String(Number(n.toFixed(2)));

  // What the visitor typed. Kept apart from opts so an invalid value can stay on screen while the
  // last valid one keeps running; refreshed when the setting changes from elsewhere (a goal).
  let dimText = $state(untrack(() => String(opts.maxDim)));
  let mbInput = $state(untrack(() => mbText(opts.maxMB)));
  $effect(() => {
    const v = opts.maxDim;
    untrack(() => { if (Math.round(Number(dimText)) !== v) dimText = String(v); });
  });
  $effect(() => {
    const v = opts.maxMB;
    untrack(() => { if (Number(mbInput) !== v) mbInput = mbText(v); });
  });

  let dimError = $derived.by(() => {
    const n = Number(dimText);
    return dimText.trim() === '' || !Number.isFinite(n) || n < 1
      ? `Type a size of 1 px or more. Using ${opts.maxDim} px until then.`
      : '';
  });
  let mbError = $derived.by(() => {
    const n = Number(mbInput);
    return mbInput.trim() === '' || !Number.isFinite(n) || n < 0.1
      ? `Type a size of 0.1 MB or more. Using ${mbText(opts.maxMB)} MB until then.`
      : '';
  });

  function onDim(e: Event) {
    dimText = (e.currentTarget as HTMLInputElement).value;
    const n = Math.round(Number(dimText));
    if (dimText.trim() !== '' && Number.isFinite(n) && n >= 1) onChange({ maxDim: n });
  }
  function onMb(e: Event) {
    mbInput = (e.currentTarget as HTMLInputElement).value;
    const n = Number(mbInput);
    if (mbInput.trim() !== '' && Number.isFinite(n) && n >= 0.1) onChange({ maxMB: n });
  }
  // Leaving a field with an unusable value puts the value in use back.
  function onDimBlur() { if (dimError) dimText = String(opts.maxDim); }
  function onMbBlur() { if (mbError) mbInput = mbText(opts.maxMB); }

  let level = $derived(qualityLevelOf(opts.qualityFloor));
  let example = $derived(
    makeOutName('my-photo.jpg', opts, opts.outputFormat === 'auto' ? null : extForFmt(opts.outputFormat)),
  );
  // Width fitted to the value, 6ch to 8ch plus room for the padding.
  const fit = (s: string) => `${Math.min(8, Math.max(6, s.length + 2))}ch`;
</script>

<div class="sc-fine">
  <div class="sc-line">
    <label class="sc-sentence">
      Fit within
      <input
        class="sc-input sc-input--num"
        type="number" inputmode="numeric" min="1" step="1"
        value={dimText}
        style="--sc-input-w: {fit(dimText)}"
        aria-invalid={dimError ? 'true' : undefined}
        aria-describedby={dimError ? `${uid}-dim-err` : undefined}
        oninput={onDim}
        onblur={onDimBlur}
      />
      px on the longest side
    </label>
    {#if dimError}<p class="sc-field-error" id="{uid}-dim-err">{dimError}</p>{/if}
  </div>

  <div class="sc-line">
    <label class="sc-sentence">
      Keep each file under
      <input
        class="sc-input sc-input--num"
        type="number" inputmode="decimal" min="0.1" step="0.1"
        value={mbInput}
        style="--sc-input-w: {fit(mbInput)}"
        aria-invalid={mbError ? 'true' : undefined}
        aria-describedby={mbError ? `${uid}-mb-err` : undefined}
        oninput={onMb}
        onblur={onMbBlur}
      />
      MB
    </label>
    {#if mbError}<p class="sc-field-error" id="{uid}-mb-err">{mbError}</p>{/if}
  </div>

  <div class="sc-line">
    <div class="sc-sentence">
      <span id="{uid}-floor">Never let quality drop below</span>
      <div class="sc-seg sc-seg--quality" role="group" aria-labelledby="{uid}-floor">
        {#each LEVELS as l (l.id)}
          <button
            type="button"
            aria-pressed={level === l.id}
            onclick={() => onChange({ qualityFloor: QUALITY_FLOOR[l.id] })}
          >{l.label}</button>
        {/each}
      </div>
    </div>
  </div>

  <div class="sc-line">
    <div class="sc-sentence">
      <label for="{uid}-prefix">Start file names with</label>
      <input
        id="{uid}-prefix"
        class="sc-input sc-input--text"
        type="text" autocomplete="off" spellcheck="false" maxlength="40"
        value={opts.prefix}
        aria-describedby="{uid}-example"
        oninput={(e) => onChange({ prefix: e.currentTarget.value })}
      />
      <span class="sc-example" id="{uid}-example">for example <b>{example}</b></span>
    </div>
  </div>
</div>

<style>
  .sc-fine { display: grid; gap: var(--sc-space-md); }
  .sc-line { display: grid; gap: var(--sc-space-2xs); }
  .sc-sentence { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-xs); }
  .sc-input {
    min-height: var(--sc-input-height);
    padding: 0 var(--sc-space-sm);
    border-radius: var(--sc-input-radius);
    background: var(--sc-input-bg);
    border: var(--sc-size-hairline) solid var(--sc-input-border);
    color: var(--sc-input-text);
    transition: border-color var(--sc-duration-instant) var(--sc-easing-standard);
  }
  .sc-input--num {
    width: calc(var(--sc-input-w, 6ch) + 2 * var(--sc-space-sm));
    text-align: end;
    font-variant-numeric: tabular-nums;
    font-weight: var(--sc-font-weight-semibold);
    appearance: textfield;
    -moz-appearance: textfield;
  }
  /* No spin buttons: they crowd a short figure; the arrow keys still step the value. */
  .sc-input--num::-webkit-inner-spin-button,
  .sc-input--num::-webkit-outer-spin-button { -webkit-appearance: none; appearance: none; margin: 0; }
  .sc-input--text { width: calc(12ch + 2 * var(--sc-space-sm)); }
  .sc-input[aria-invalid='true'] { border-color: var(--sc-input-border-error); }
  .sc-field-error { color: var(--sc-text-error); }
  .sc-example { color: var(--sc-text-muted); overflow-wrap: anywhere; }
  .sc-example b { color: var(--sc-text-primary); font-weight: var(--sc-font-weight-semibold); }

  /* Smaller quality segments on fine pointers only; touch keeps 44 px. */
  @media (pointer: fine) {
    .sc-seg--quality > button { min-height: calc(var(--sc-size-control-sm) - 2 * var(--sc-size-hairline)); }
  }
</style>
