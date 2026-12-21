<script lang="ts">
  // One settings group: a full-width disclosure button with the group's name and its current
  // value as a sentence, then the controls when open. The heading level sits under the pane's h2.
  import type { Snippet } from 'svelte';
  import Icon from '../ui/Icon.svelte';

  interface Props {
    title: string;
    summary: string;
    open?: boolean;
    children: Snippet;
  }
  let { title, summary, open = $bindable(false), children }: Props = $props();

  const uid = $props.id();
</script>

<div class="sc-group">
  <h3 class="sc-group-h">
    <button
      type="button"
      class="sc-group-head"
      aria-expanded={open}
      aria-controls="{uid}-body"
      onclick={() => (open = !open)}
    >
      <span class="sc-group-text">
        <span class="sc-group-title">{title}</span>
        <span class="sc-group-sum">{summary}</span>
      </span>
      <Icon name="chevron" class="sc-group-chev" />
    </button>
  </h3>
  <div class="sc-group-body" id="{uid}-body" hidden={!open}>
    {@render children()}
  </div>
</div>

<style>
  .sc-group { border-block-end: var(--sc-size-hairline) solid var(--sc-settings-group-rule); }
  .sc-group-h { font: inherit; margin: 0; }
  .sc-group-head {
    display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center;
    gap: var(--sc-space-sm);
    width: 100%; min-height: calc(var(--sc-size-control-lg) + var(--sc-space-xs));
    padding: var(--sc-space-xs) 0;
    background: var(--sc-surface-clear); border: 0; border-radius: var(--sc-radius-sm);
    text-align: start;
  }
  .sc-group-text { display: grid; min-width: 0; }
  .sc-group-title { color: var(--sc-settings-group-title); font-weight: var(--sc-font-weight-bold); }
  .sc-group-sum {
    color: var(--sc-settings-group-summary);
    font-size: var(--sc-font-size-small);
    line-height: var(--sc-font-leading-compact);
    letter-spacing: var(--sc-font-tracking-small);
    font-variant-numeric: tabular-nums;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .sc-group-head :global(.sc-group-chev) {
    color: var(--sc-text-muted);
    transition: rotate var(--sc-duration-fast) var(--sc-easing-standard);
  }
  .sc-group-head:hover :global(.sc-group-chev) { color: var(--sc-text-primary); }
  .sc-group-head[aria-expanded='true'] :global(.sc-group-chev) { rotate: 180deg; }

  .sc-group-body {
    display: grid; gap: var(--sc-space-md);
    padding-block-end: var(--sc-space-lg);
  }
  .sc-group-body[hidden] { display: none; }
</style>
