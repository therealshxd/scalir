<script lang="ts">
  // Protect and clean is not built yet. This is the whole of its screen, so replacing it is one
  // component: the job switch already points here.
  import type { Snippet } from 'svelte';
  import Icon from '../ui/Icon.svelte';
  let { notice }: { notice?: Snippet } = $props();
  const uid = $props.id();
</script>

<section class="sc-pane sc-pane--compare" aria-labelledby="{uid}-h">
  <div class="sc-pane-head"><h2 id="{uid}-h">Protect and clean</h2></div>
  <div class="sc-pane-body sc-protect-body">
    {@render notice?.()}
    <div class="sc-protect-soon">
      <Icon name="lock" class="sc-protect-icon" />
      <p class="sc-protect-h">Coming in the next update</p>
      <p class="sc-muted">Add or remove a password, redact words and remove hidden details. Make smaller and Organise pages work today.</p>
    </div>
  </div>
</section>

<style>
  .sc-protect-body { padding: var(--sc-space-lg); }
  .sc-protect-soon {
    display: grid; justify-items: center; gap: var(--sc-space-2xs); text-align: center;
    padding: var(--sc-space-2xl) var(--sc-space-lg);
    border-radius: var(--sc-compare-frame-radius); background: var(--sc-surface-sunken);
  }
  .sc-protect-soon :global(.sc-protect-icon) { width: var(--sc-space-xl); height: var(--sc-space-xl); color: var(--sc-text-muted); }
  .sc-protect-h { font-weight: var(--sc-font-weight-semibold); }
  .sc-protect-soon p { margin: 0; max-width: 44ch; text-wrap: pretty; }
</style>
