<script lang="ts">
  // A sentence with a number in it ("Make them [1600] px wide"); the sentence is the input's
  // label. A value that cannot be used (empty, too small, too big) stays on screen with a line
  // saying what to type, while the last valid value stays in use, so no run starts with it.
  import { untrack } from 'svelte';

  interface Props {
    before: string;                  // the words before the input
    after: string;                   // the words after it
    value: number;                   // the value in use
    min: number;
    max?: number;
    step?: number;
    decimal?: boolean;               // allow decimals (MB)
    unit: string;                    // for the error line: "px", "MB", "%"
    onChange: (n: number) => void;
  }
  let { before, after, value, min, max, step = 1, decimal = false, unit, onChange }: Props = $props();

  const uid = $props.id();
  const show = (n: number) => String(Number(n.toFixed(2)));

  let text = $state(untrack(() => show(value)));
  $effect(() => {
    const v = value;
    untrack(() => { if (parse(text) !== v) text = show(v); });
  });

  function parse(t: string): number | null {
    if (t.trim() === '') return null;
    const n = decimal ? Number(t) : Math.round(Number(t));
    if (!Number.isFinite(n) || n < min || (max !== undefined && n > max)) return null;
    return n;
  }

  let error = $derived.by(() => {
    if (parse(text) !== null) return '';
    const range = max !== undefined ? `from ${min} to ${max}${unit === '%' ? '%' : ` ${unit}`}` : `of ${min} ${unit} or more`;
    const using = unit === '%' ? `${show(value)}%` : `${show(value)} ${unit}`;
    return `Type a number ${range}. Using ${using} until then.`;
  });

  function onInput(e: Event) {
    text = (e.currentTarget as HTMLInputElement).value;
    const n = parse(text);
    if (n !== null) onChange(n);
  }
  function onBlur() { if (error) text = show(value); }

  const fit = (s: string) => `${Math.min(8, Math.max(6, s.length + 2))}ch`;
</script>

<div class="sc-line">
  <label class="sc-sentence">
    {before}
    <input
      class="sc-input sc-input--num"
      type="number"
      inputmode={decimal ? 'decimal' : 'numeric'}
      {min} {max} {step}
      value={text}
      style="--sc-input-w: {fit(text)}"
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={error ? `${uid}-err` : undefined}
      oninput={onInput}
      onblur={onBlur}
    />
    {after}
  </label>
  {#if error}<p class="sc-field-error" id="{uid}-err">{error}</p>{/if}
</div>

<style>
  .sc-line { display: grid; gap: var(--sc-space-2xs); }
  .sc-sentence { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-xs); }
  .sc-input {
    min-height: var(--sc-input-height);
    padding: 0 var(--sc-space-sm);
    border-radius: var(--sc-input-radius);
    background: var(--sc-input-bg);
    border: var(--sc-size-hairline) solid var(--sc-input-border);
    color: var(--sc-input-text);
  }
  .sc-input--num {
    width: calc(var(--sc-input-w, 6ch) + 2 * var(--sc-space-sm));
    text-align: end;
    font-variant-numeric: tabular-nums;
    font-weight: var(--sc-font-weight-semibold);
    appearance: textfield;
    -moz-appearance: textfield;
  }
  .sc-input--num::-webkit-inner-spin-button,
  .sc-input--num::-webkit-outer-spin-button { -webkit-appearance: none; appearance: none; margin: 0; }
  .sc-input[aria-invalid='true'] { border-color: var(--sc-input-border-error); }
  .sc-field-error { color: var(--sc-text-error); }
</style>
