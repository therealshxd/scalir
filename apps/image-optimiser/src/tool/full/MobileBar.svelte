<script lang="ts">
  // The phone's action bar, fixed to the foot of the screen so the one thing most visitors want,
  // Download all, never scrolls away, and Settings is one thumb-reach tap. Only under 720 px (the
  // top bar carries the same actions above that). With nothing added, only Settings shows.
  import Icon from '../ui/Icon.svelte';

  interface Props {
    hasFiles: boolean;
    canDownload: boolean;
    canSaveFolder: boolean;
    onSettings?: () => void;           // the PDF tool has no settings sheet
    onSaveFolder: () => void;
    onDownloadAll: () => void;
    primaryLabel?: string;             // "Download PDF"; the default is "Download all (ZIP)"
  }
  let { hasFiles, canDownload, canSaveFolder, onSettings, onSaveFolder, onDownloadAll, primaryLabel }: Props = $props();
</script>

<div class="sc-mbar" role="region" aria-label="Actions">
  {#if onSettings}
    <button type="button" class="sc-btn sc-btn--secondary" aria-haspopup="dialog" onclick={onSettings}>
      <Icon name="sliders" />Settings
    </button>
  {/if}
  {#if hasFiles && canSaveFolder}
    <button type="button" class="sc-btn sc-btn--secondary" data-track="save-folder" disabled={!canDownload} onclick={onSaveFolder}>
      <Icon name="folder" /><span class="sc-vh">Save all to folder</span>
    </button>
  {/if}
  {#if hasFiles}
    <button type="button" class="sc-btn sc-btn--primary sc-mbar-main" data-track="download-zip" disabled={!canDownload} onclick={onDownloadAll}>
      <Icon name="down" />{#if primaryLabel}{primaryLabel}{:else}Download all<span class="sc-vh"> (ZIP)</span>{/if}
    </button>
  {/if}
</div>

<style>
  .sc-mbar { display: none; }
  @media (max-width: 719px) {
    .sc-mbar {
      position: fixed; inset-inline: 0; inset-block-end: 0; z-index: 5;
      display: flex; gap: var(--sc-space-xs);
      padding: var(--sc-space-sm) var(--sc-space-md) calc(var(--sc-space-sm) + env(safe-area-inset-bottom, 0px));
      background: var(--sc-topbar-bg);
      border-block-start: var(--sc-size-hairline) solid var(--sc-topbar-border);
    }
    .sc-mbar :global(.sc-btn) { padding-inline: var(--sc-space-sm); flex: none; }
    .sc-mbar :global(.sc-btn:has(.sc-vh)) { min-width: var(--sc-size-control-md); padding-inline: 0; }
    .sc-mbar :global(.sc-mbar-main) { flex: 1 1 auto; min-width: 0; }
  }
</style>
