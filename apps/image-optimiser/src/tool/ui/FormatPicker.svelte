<script lang="ts">
  // "Save as": the output format as one segmented row of pressed buttons.
  import type { OutputFormat } from '../../core/types';

  let { value, onPick, label = 'Save as' }: { value: OutputFormat; onPick: (f: OutputFormat) => void; label?: string } = $props();

  const uid = $props.id();
  const lid = `${uid}-save-as`;

  const FORMATS: readonly { id: OutputFormat; label: string }[] = [
    { id: 'auto', label: 'Auto' },
    { id: 'jpeg', label: 'JPG' },
    { id: 'png', label: 'PNG' },
    { id: 'webp', label: 'WebP' },
    { id: 'avif', label: 'AVIF' },
  ];
</script>

<div class="sc-format">
  <span class="sc-label" id={lid}>{label}</span>
  <div class="sc-seg-frame">
    <div class="sc-seg" role="group" aria-labelledby={lid}>
      {#each FORMATS as f (f.id)}
        <button type="button" aria-pressed={value === f.id} onclick={() => onPick(f.id)}>{f.label}</button>
      {/each}
    </div>
  </div>
</div>

<style>
  .sc-format { display: flex; align-items: center; gap: var(--sc-space-sm); min-width: 0; }
  .sc-label {
    color: var(--sc-text-muted);
    font-size: var(--sc-font-size-small);
    font-weight: var(--sc-font-weight-semibold);
    letter-spacing: var(--sc-font-tracking-small);
    white-space: nowrap;
  }
  /* Scrolls sideways only if a very narrow page cannot fit the five segments; the padding keeps a
     focused segment's ring inside the scroll frame. */
  .sc-seg-frame {
    min-width: 0;
    overflow-x: auto;
    padding: calc(var(--sc-focus-width) + var(--sc-focus-offset));
    margin: calc(-1 * (var(--sc-focus-width) + var(--sc-focus-offset)));
    scrollbar-width: thin;
    scrollbar-color: var(--sc-border-subtle) var(--sc-surface-sunken);
  }

  @container sc-tool (max-width: 559px) {
    .sc-format { flex-direction: column; align-items: stretch; gap: var(--sc-space-xs); width: 100%; }
    .sc-seg-frame :global(.sc-seg) { display: flex; width: 100%; }
    .sc-seg-frame :global(.sc-seg > button) { flex: 1 1 auto; padding-inline: var(--sc-space-xs); }
  }
</style>
