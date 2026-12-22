<script lang="ts">
  // The idle body: where files go in. The real drop target is the whole page (EmbedTool listens
  // on the document); this zone shows it, and lights up while files are dragged anywhere.
  import Icon from './Icon.svelte';

  interface Props {
    dragging: boolean;
    canPickFolder: boolean;
    loadingSamples: boolean;
    onChooseFiles: () => void;
    onChooseFolder: () => void;
    onSamples: () => void;
    level?: 2 | 3;                    // 3 under a pane heading (the full app)
    where?: string;                   // "on this page" (embed) or "in this window" (full app)
    kind?: 'images' | 'pdfs';
    /** The PDF job the zone is for: what the lead and the foot line say. */
    job?: 'smaller' | 'pages';
  }
  let {
    dragging, canPickFolder, loadingSamples, onChooseFiles, onChooseFolder, onSamples,
    level = 2, where = 'on this page', kind = 'images', job = 'smaller',
  }: Props = $props();

  let things = $derived(kind === 'pdfs' ? 'PDFs' : 'images');

  // The desktop app's window cannot open its own files in a new window: it links to the web copy.
  const LICENCES = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
    ? 'https://app.scalir.org/third-party-licences.txt'
    : 'third-party-licences.txt';

  const uid = $props.id();
</script>

<div class="sc-drop" class:sc-drop--active={dragging} role="region" aria-labelledby="{uid}-drop-h">
  <Icon name="upload" class="sc-drop-icon" />
  <svelte:element this={`h${level}`} class="sc-drop-h" id="{uid}-drop-h">{dragging ? 'Drop to start' : job === 'pages' && kind === 'pdfs' ? 'Drop PDFs to put their pages in order' : `Drop ${things} anywhere ${where}`}</svelte:element>
  <p class="sc-drop-lead">{job === 'pages' && kind === 'pdfs' ? 'Merge several files, reorder, rotate, delete or save just some pages.' : 'They start shrinking the moment they land.'}</p>
  <div class="sc-drop-actions">
    <button type="button" class="sc-btn sc-btn--primary sc-btn--lg" onclick={onChooseFiles}>Choose files</button>
    {#if canPickFolder}
      <button type="button" class="sc-btn sc-btn--secondary sc-btn--lg" onclick={onChooseFolder}>
        <Icon name="folder" />Choose folder…
      </button>
    {/if}
    {#if kind === 'images'}
      <button
        type="button"
        class="sc-btn sc-btn--secondary sc-btn--lg"
        aria-disabled={loadingSamples}
        onclick={() => { if (!loadingSamples) onSamples(); }}
      >{loadingSamples ? 'Loading sample photos…' : 'Try with sample photos'}</button>
    {/if}
  </div>
  <p class="sc-drop-formats">{kind === 'pdfs' ? (job === 'pages' ? 'PDF pages become JPG, PNG or WebP too.' : 'Text stays sharp and searchable. Pictures shrink to suit.') : 'JPG, PNG, WebP, AVIF, HEIC, GIF, TIFF and BMP'}</p>
  <p class="sc-drop-private"><span class="sc-dot" aria-hidden="true"></span>Nothing is uploaded. Your {things} stay on this device.</p>
  {#if where === 'in this window'}
    <p class="sc-drop-credits"><a href={LICENCES} target="_blank" rel="noopener">Open source licences<span class="sc-vh">{" (opens in a new tab)"}</span></a></p>
  {/if}
</div>

<style>
  .sc-drop {
    display: flex; flex-direction: column; align-items: center; text-align: center;
    padding: var(--sc-space-2xl) var(--sc-space-lg);
    background: var(--sc-dropzone-bg);
    border: var(--sc-size-hairline) dashed var(--sc-dropzone-border);
    border-radius: var(--sc-dropzone-radius);
    transition: background-color var(--sc-duration-fast) var(--sc-easing-standard),
      border-color var(--sc-duration-fast) var(--sc-easing-standard);
  }
  .sc-drop--active {
    background: var(--sc-dropzone-bg-active);
    border-style: solid;
    border-color: var(--sc-dropzone-border-active);
  }
  .sc-drop :global(.sc-drop-icon) {
    width: var(--sc-space-xl); height: var(--sc-space-xl);
    color: var(--sc-action-primary);
    transition: translate var(--sc-duration-base) var(--sc-easing-out);
  }
  .sc-drop--active :global(.sc-drop-icon) { translate: 0 calc(-1 * var(--sc-space-2xs)); }
  .sc-drop-h {
    margin-block: var(--sc-space-md) var(--sc-space-2xs);
    font-size: var(--sc-font-size-heading);
    font-weight: var(--sc-font-weight-bold);
    line-height: var(--sc-font-leading-snug);
    text-wrap: balance;
  }
  .sc-drop-lead { color: var(--sc-text-muted); text-wrap: balance; }
  .sc-drop-actions {
    display: flex; flex-wrap: wrap; justify-content: center; gap: var(--sc-space-sm);
    margin-block: var(--sc-space-lg) var(--sc-space-md);
  }
  .sc-drop-actions :global(.sc-btn[aria-disabled='true']) { color: var(--sc-text-muted); cursor: progress; }
  .sc-drop-formats {
    color: var(--sc-text-muted);
    font-size: var(--sc-font-size-small);
    line-height: var(--sc-font-leading-compact);
    letter-spacing: var(--sc-font-tracking-small);
    text-wrap: balance;
  }

  .sc-drop-private {
    display: block; text-wrap: balance;
    margin-block-start: var(--sc-space-md);
    color: var(--sc-text-muted);
    font-size: var(--sc-font-size-small);
    line-height: var(--sc-font-leading-compact);
    letter-spacing: var(--sc-font-tracking-small);
  }
  .sc-drop-private .sc-dot {
    display: inline-block; vertical-align: middle; margin-inline-end: var(--sc-space-xs);
    width: var(--sc-space-xs); height: var(--sc-space-xs);
    border-radius: var(--sc-radius-pill); background: var(--sc-state-done);
  }

  @container sc-tool (max-width: 559px) {
    .sc-drop { padding: var(--sc-space-xl) var(--sc-space-md); }
    .sc-drop-actions { flex-direction: column; align-items: stretch; width: 100%; }
  }
  .sc-drop-credits { margin-block-start: var(--sc-space-xs); font-size: var(--sc-font-size-small); }
  .sc-drop-credits a { color: var(--sc-text-muted); }
</style>
