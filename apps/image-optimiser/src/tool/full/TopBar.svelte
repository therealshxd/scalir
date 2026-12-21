<script lang="ts">
  // The full app's top bar: the mark and name back to scalir.org, where the app is running, the
  // tool switch (Images now, PDFs soon), the running totals, then Donate, Save all to folder
  // (where the browser can write to a folder) and Download all (ZIP). It is not sticky: the panes
  // scroll beneath it, so it never covers focus.
  import Icon from '../ui/Icon.svelte';
  import { fmtTotal, type Running } from '../ui/format';

  interface Props {
    assetBase: string;          // where the app's icons are served from, with a trailing slash
    host: string;               // "app.scalir.org", or '' to leave it out (the desktop app)
    totals: Running;
    canDownload: boolean;       // finished files and nothing running: Save all and Download all
    canSaveFolder: boolean;     // the browser can write to a folder the visitor picks
    onSaveFolder: () => void;
    onDownloadAll: () => void;
  }
  let { assetBase, host, totals, canDownload, canSaveFolder, onSaveFolder, onDownloadAll }: Props = $props();

  const HOME = 'https://scalir.org';
  const DONATE = 'https://www.paypal.com/ncp/payment/5ZZUTJ98X9E78';

  let images = $derived(totals.count === 1 ? '1 image' : `${totals.count} images`);
</script>

<header class="sc-topbar">
  <div class="sc-topbar-start">
    <a class="sc-brand" href={HOME} target="_blank" rel="noreferrer">
      <img src="{assetBase}favicon-256.png" alt="" width="24" height="24" />
      <span>Scalir<span class="sc-vh">, back to scalir.org</span></span>
    </a>
    {#if host}<span class="sc-host sc-small">{host}</span>{/if}
    <div class="sc-seg sc-switch" role="group" aria-label="Tool">
      <button type="button" aria-pressed="true">Images</button>
      <button type="button" aria-pressed="false" aria-disabled="true" class="sc-switch-soon">
        PDFs <span class="sc-badge sc-badge--soon">Soon</span>
      </button>
    </div>
  </div>

  <p class="sc-totals sc-small">
    {#if totals.count === 0}
      No images yet, <span class="sc-fig sc-totals-fig">0 bytes</span> uploaded
    {:else}
      {images},
      <span class="sc-fig sc-totals-fig">{fmtTotal(totals.before)}</span> to
      <span class="sc-fig sc-totals-fig" class:sc-ok={totals.pct >= 0} class:sc-totals-warn={totals.pct < 0}>{fmtTotal(totals.after)}</span>,
      <span class="sc-fig sc-totals-fig">0 bytes</span> uploaded
    {/if}
  </p>

  <div class="sc-topbar-actions">
    <a class="sc-btn sc-btn--secondary" href={DONATE} target="_blank" rel="noreferrer">
      <Icon name="heart" class="sc-heart" />Donate<span class="sc-vh">{" (opens PayPal in a new tab)"}</span>
    </a>
    {#if canSaveFolder}
      <button
        type="button"
        class="sc-btn sc-btn--secondary"
        data-track="save-folder"
        disabled={!canDownload}
        onclick={onSaveFolder}
      ><Icon name="folder" />Save all to folder</button>
    {/if}
    <button
      type="button"
      class="sc-btn sc-btn--primary"
      data-track="download-zip"
      disabled={!canDownload}
      onclick={onDownloadAll}
    ><Icon name="down" />Download all (ZIP)</button>
  </div>
</header>

<style>
  .sc-topbar {
    display: flex; flex-wrap: wrap; align-items: center;
    gap: var(--sc-space-xs) var(--sc-space-lg);
    min-height: var(--sc-topbar-height);
    padding: var(--sc-space-2xs) var(--sc-space-lg);
    background: var(--sc-topbar-bg);
    border-block-end: var(--sc-size-hairline) solid var(--sc-topbar-border);
  }
  .sc-topbar-start { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-xs) var(--sc-space-md); }

  .sc-brand {
    display: inline-flex; align-items: center; gap: var(--sc-space-xs);
    min-height: var(--sc-size-control-md); padding-inline-end: var(--sc-space-2xs);
    border-radius: var(--sc-radius-sm);
    color: var(--sc-text-primary); font-weight: var(--sc-font-weight-bold); text-decoration: none;
  }
  .sc-brand:hover { color: var(--sc-text-primary); }
  .sc-brand img { width: var(--sc-space-lg); height: var(--sc-space-lg); border-radius: var(--sc-radius-sm); }
  .sc-host { color: var(--sc-text-muted); }

  .sc-topbar .sc-switch > button {
    min-height: calc(var(--sc-size-control-md) - 2 * var(--sc-size-hairline));
    min-width: 0;
    font-size: var(--sc-font-size-small);
    display: inline-flex; align-items: center; gap: var(--sc-space-2xs);
  }
  @media (pointer: fine) {
    .sc-topbar .sc-switch > button { min-height: calc(var(--sc-size-control-sm) - 2 * var(--sc-size-hairline)); }
  }
  .sc-topbar .sc-switch > .sc-switch-soon { color: var(--sc-text-muted); cursor: not-allowed; }
  .sc-topbar .sc-switch > .sc-switch-soon:hover { background: var(--sc-surface-clear); }
  .sc-switch .sc-badge { padding-block: 0; background: var(--sc-badge-soon-bg); color: var(--sc-badge-soon-text); }

  .sc-totals {
    flex: 1 1 auto; margin: 0; text-align: center;
    color: var(--sc-text-muted);
  }
  .sc-totals-fig { color: var(--sc-text-primary); }
  .sc-totals-fig.sc-ok { color: var(--sc-text-ok); }
  .sc-totals-fig.sc-totals-warn { color: var(--sc-text-warn); }

  .sc-topbar-actions { display: flex; gap: var(--sc-space-sm); }
  .sc-topbar-actions :global(.sc-heart) { color: var(--sc-text-primary); }

  /* Two columns: no host label, the totals take their own line under the bar's controls. */
  @media (max-width: 1119px) {
    .sc-host { display: none; }
    .sc-topbar-actions { margin-inline-start: auto; }
    .sc-totals { order: 3; flex-basis: 100%; text-align: start; padding-block-end: var(--sc-space-2xs); }
  }
  /* Stacked: mark, then the totals line, then the actions sharing the width; where three do not
     fit on one line, Download all takes a line of its own under the other two. */
  @media (max-width: 719px) {
    .sc-topbar { padding-inline: var(--sc-space-md); }
    .sc-topbar .sc-switch { display: none; }
    .sc-totals { order: 2; padding-block-end: 0; }
    .sc-topbar-actions { order: 3; flex-basis: 100%; flex-wrap: wrap; margin-inline-start: 0; padding-block-end: var(--sc-space-xs); }
    .sc-topbar-actions > :global(*) { flex: 1 1 auto; }
  }
</style>
