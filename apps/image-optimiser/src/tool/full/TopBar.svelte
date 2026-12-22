<script lang="ts">
  // The full app's top bar: the mark and name back to scalir.org, where the app is running, the
  // tool switch (Images, PDFs), the running totals, then Donate, Save all to folder
  // (where the browser can write to a folder) and Download all (ZIP). It is not sticky: the panes
  // scroll beneath it, so it never covers focus.
  import Icon from '../ui/Icon.svelte';
  import { fmtTotal, type Running } from '../ui/format';
  import type { Job } from '../jobs';

  interface Props {
    assetBase: string;          // where the app's icons are served from, with a trailing slash
    host: string;               // "app.scalir.org", or '' to leave it out (the desktop app)
    totals: Running;
    processing: boolean;        // a run is going: the totals show how far it is
    canDownload: boolean;       // finished files and nothing running: Save all and Download all
    canSaveFolder: boolean;     // the browser can write to a folder the visitor picks
    onSaveFolder: () => void;
    onDownloadAll: () => void;
    tool?: 'images' | 'pdfs';
    onTool?: (t: 'images' | 'pdfs') => void;   // shows the switch
    job?: Job;                  // the PDF job showing; the page heading and the totals follow it
    /** Replaces the primary action's words ("Download PDF", "Download 3 PDFs (ZIP)"). */
    primaryLabel?: string;
    /** No primary in the bar: the job keeps its own (redaction's lives with the marks). */
    primaryHidden?: boolean;
    /** The totals line in the job's own words ("42 pages in 1 file"), when the job is not about sizes. */
    totalsText?: string;
    /** A job's own run, shown on the bar's foot. */
    runLabel?: string;
  }
  let { assetBase, host, totals, processing, canDownload, canSaveFolder, onSaveFolder, onDownloadAll, tool = 'images', onTool, job = 'smaller', primaryLabel, primaryHidden = false, totalsText, runLabel }: Props = $props();

  const HOME = 'https://scalir.org';
  const SHAD = 'https://shad.digital';
  const DONATE = 'https://www.paypal.com/ncp/payment/5ZZUTJ98X9E78';

  let images = $derived(
    tool === 'pdfs'
      ? (totals.count === 1 ? '1 PDF' : `${totals.count} PDFs`)
      : (totals.count === 1 ? '1 image' : `${totals.count} images`),
  );
</script>

<header class="sc-topbar">
  <h1 class="sc-vh">{tool === 'pdfs' ? (job === 'pages' ? 'Scalir PDF page organiser' : job === 'protect' ? 'Scalir PDF protect and clean' : 'Scalir PDF compressor') : 'Scalir image optimiser'}</h1>
  <div class="sc-topbar-start">
    <a class="sc-brand" href={HOME} target="_blank" rel="noreferrer">
      <img src="{assetBase}favicon-256.png" alt="" width="24" height="24" />
      <span class="sc-brand-name">Scalir<span class="sc-vh">, back to scalir.org</span></span>
    </a>
    <a class="sc-by sc-small" href={SHAD} target="_blank" rel="noopener">by Shad Digital<span class="sc-vh">{" (opens in a new tab)"}</span></a>
    {#if host}<span class="sc-host sc-small">{host}</span>{/if}
    {#if onTool}
      <div class="sc-seg sc-seg--sm" role="group" aria-label="Tool">
        <button type="button" aria-pressed={tool === 'images'} onclick={() => onTool('images')}>Images</button>
        <button type="button" aria-pressed={tool === 'pdfs'} data-track="tool-pdf" onclick={() => onTool('pdfs')}>PDFs</button>
      </div>
    {/if}
  </div>

  <p class="sc-totals sc-small">
    {#if totalsText && !processing}
      {totalsText}
    {:else if totals.count === 0}
      {tool === 'pdfs' ? 'No PDFs yet' : 'No images yet'}
    {:else if processing}
      Working: <span class="sc-fig sc-totals-fig">{totals.done} of {totals.count}</span> done, on your device
    {:else}
      {images},
      <span class="sc-fig sc-totals-fig">{fmtTotal(totals.before)}</span> to
      <span class="sc-fig sc-totals-fig" class:sc-ok={totals.pct >= 0} class:sc-totals-warn={totals.pct < 0}>{fmtTotal(totals.after)}</span>
    {/if}
  </p>

  <div class="sc-topbar-actions">
    <a class="sc-quiet sc-donate" href={DONATE} target="_blank" rel="noreferrer">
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
    {#if !primaryHidden}
      <button
        type="button"
        class="sc-btn sc-btn--primary"
        data-track="download-zip"
        disabled={!canDownload}
        onclick={onDownloadAll}
      ><Icon name="down" />{primaryLabel ?? 'Download all (ZIP)'}</button>
    {/if}
  </div>
  {#if processing && totals.count > 0}
    <div class="sc-run" role="progressbar" aria-label={runLabel ?? (tool === 'pdfs' ? 'PDFs done' : 'Images done')} aria-valuemin="0" aria-valuemax={totals.count} aria-valuenow={totals.done}>
      <i style:transform="scaleX({totals.count ? totals.done / totals.count : 0})"></i>
    </div>
  {/if}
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
  .sc-topbar { position: relative; }
  /* How far the run is: a thin bar on the bar's foot. It fills by scaleX, never by width. */
  .sc-run { position: absolute; inset-inline: 0; inset-block-end: calc(-1 * var(--sc-size-hairline)); height: var(--sc-progress-height); background: var(--sc-progress-track); }
  .sc-run i { display: block; height: 100%; background: var(--sc-progress-fill); transform-origin: left center; transition: transform var(--sc-duration-base) var(--sc-easing-out); }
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
  /* The address only where there is room for it beside the totals and the actions. */
  @media (max-width: 1599px) { .sc-host { display: none; } }
  /* The family line: quiet, muted, and underlined only on hover and focus so it never competes
     with the work. */
  .sc-by {
    display: inline-flex; align-items: center; min-height: var(--sc-size-control-md);
    color: var(--sc-text-muted); text-decoration: none;
  }
  .sc-by:hover { color: var(--sc-text-primary); text-decoration: underline; text-underline-offset: 0.2em; }


  .sc-totals {
    flex: 1 1 auto; margin: 0; text-align: center;
    color: var(--sc-text-muted);
  }
  .sc-totals-fig { color: var(--sc-text-primary); }
  .sc-totals-fig.sc-ok { color: var(--sc-text-ok); }
  .sc-totals-fig.sc-totals-warn { color: var(--sc-text-warn); }

  .sc-topbar-actions { display: flex; gap: var(--sc-space-sm); }
  .sc-topbar-actions { align-items: center; }
  .sc-donate { color: var(--sc-text-muted); font-weight: var(--sc-font-weight-semibold); text-decoration: none; padding-inline: var(--sc-space-xs); }
  .sc-donate:hover { color: var(--sc-text-primary); }
  .sc-topbar-actions :global(.sc-heart) { color: var(--sc-text-link); }

  /* One primary action per state: with nothing added, the drop zone's Choose files is it. */
  :global(.sc-app--empty) .sc-topbar-actions > :global(.sc-btn) { display: none; }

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
    /* Row one: the mark and the family line, Donate at the end. Row two: the totals. Then the
       export actions at the full width, the primary one first. */
    .sc-topbar-start { order: 1; flex: 1 1 auto; }
    .sc-topbar-actions { display: contents; }
    .sc-donate { order: 2; margin-inline-start: auto; }
    .sc-totals { order: 3; padding-block-end: 0; }
    /* The export actions live in the fixed bar at the foot of the screen (MobileBar). */
    .sc-topbar-actions > :global(.sc-btn) { display: none; }
    .sc-topbar { padding-block-end: var(--sc-space-sm); }
  }
</style>
