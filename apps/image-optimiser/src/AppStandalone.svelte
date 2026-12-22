<script lang="ts">
  // The standalone build's root (app.scalir.org, the self-host image and the desktop app): the
  // full app, with the desktop app's update notice above its top bar when one is waiting.
  import { onMount } from 'svelte';
  import FullApp from './tool/FullApp.svelte';
  import type { Session } from './tool/session.svelte';
  import type { PdfSession } from './tool/pdfSession.svelte';
  import type { PagesSession } from './tool/pagesSession.svelte';
  import type { Job } from './tool/jobs';

  interface Props {
    session: Session;
    track?: (event: string, data?: Record<string, unknown>) => void;
    pdf?: PdfSession;
    pages?: PagesSession;
    startTool?: 'images' | 'pdfs';
    startJob?: Job;
  }
  let { session, track, pdf, pages, startTool, startJob }: Props = $props();

  const base = import.meta.env.BASE_URL;
  // Where the app is running, for the top bar; the desktop app's webview host means nothing.
  const host = '__TAURI_INTERNALS__' in window || !/^https?:$/.test(location.protocol) ? '' : location.host;

  // Desktop (Tauri) auto-update. Every Tauri API is dynamically imported and
  // gated behind a runtime check, so the web build never loads or runs them.
  type TauriUpdate = {
    version: string;
    downloadAndInstall: (onEvent?: (e: unknown) => void) => Promise<void>;
  };
  let update = $state<TauriUpdate | null>(null);
  let installing = $state(false);
  let failed = $state(false);

  onMount(async () => {
    if (!('__TAURI_INTERNALS__' in window)) return;
    try {
      const { check } = await import('@tauri-apps/plugin-updater');
      const found = await check();
      if (found) update = found as unknown as TauriUpdate;
    } catch {
      // Offline, no published release yet, or endpoint unreachable — stay silent.
    }
  });

  async function installUpdate() {
    if (!update) return;
    installing = true;
    failed = false;
    try {
      await update.downloadAndInstall();
      const { relaunch } = await import('@tauri-apps/plugin-process');
      await relaunch();
    } catch (e) {
      installing = false;
      failed = true;
      console.error('Update failed', e);
    }
  }
</script>

<FullApp {session} assetBase={base} {host} {track} {pdf} {pages} {startTool} {startJob}>
  {#snippet banner()}
    {#if update}
      <div class="sc-update" role="region" aria-label="Update">
        <p>A new version of Scalir (v{update.version}) is available.</p>
        <div class="sc-update-actions">
          {#if failed}<p class="sc-update-err" role="alert">The update did not install. Try again, or download it from scalir.org.</p>{/if}
          <button type="button" class="sc-btn sc-btn--primary sc-btn--sm" onclick={installUpdate} disabled={installing}>
            {installing ? 'Installing…' : 'Install and restart'}
          </button>
        </div>
      </div>
    {/if}
  {/snippet}
</FullApp>

<style>
  :global(body) { margin: 0; }
  :global(html.scalir-tool) { background: var(--sc-surface-ground); color-scheme: dark; }
  .sc-update {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
    gap: var(--sc-space-sm);
    padding: var(--sc-space-xs) var(--sc-space-lg);
    background: var(--sc-surface-selected); color: var(--sc-text-primary);
    border-block-end: var(--sc-size-hairline) solid var(--sc-border-subtle);
  }
  .sc-update-actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-sm); }
  .sc-update-err { color: var(--sc-text-error); }
</style>
