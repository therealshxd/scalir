<script lang="ts">
  // The verdict marks: a tick for done and a cross for not clean, drawn here so the shared icon set
  // is left as it is. Decorative: the heading beside it says the same in words.
  let { kind }: { kind: 'tick' | 'cross' } = $props();
</script>

<svg class="sc-pp-mark sc-pp-mark--{kind}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  {#if kind === 'tick'}<path d="m5 12.5 4.5 4.5L19 7.5" />{:else}<path d="M6 6l12 12" /><path d="M18 6 6 18" />{/if}
</svg>

<style>
  .sc-pp-mark { width: 1.25em; height: 1.25em; flex: none; vertical-align: -0.2em; margin-inline-end: var(--sc-space-xs); fill: none; stroke: currentColor; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
  .sc-pp-mark--tick { color: var(--sc-state-done); }
  .sc-pp-mark--cross { color: var(--sc-state-error); }
</style>
