<script lang="ts">
  // DEV ONLY. A stand-in for the full app's shell, so the Protect and clean screens can be tried in
  // a browser and driven by the end-to-end tests before they are mounted in FullApp: a file picker
  // for the queue, a small top bar (totals, primary, secondary) and the notice slot. It is served
  // by the dev server at /protect-harness.html and is in no production build.
  import { untrack } from 'svelte';
  import ProtectPane, { type ProtectBar, type ProtectNotice } from './ProtectPane.svelte';
  import type { Pill } from './model';
  import { ensureToolStyles } from '../ui/styles';
  import { isPdf } from '../pdfSession.svelte';

  ensureToolStyles();
  let files = $state<{ name: string; bytes: Uint8Array }[]>([]);
  let pill = $state<Pill>((new URLSearchParams(location.search).get('do') as Pill) || 'add');
  let selected = $state(0);
  let bar = $state<ProtectBar>({ totals: 'No PDFs yet', primary: null, secondary: null });
  let note = $state<ProtectNotice | null>(null);
  let input: HTMLInputElement | undefined = $state();
  let dragging = $state(false);

  async function add(list: File[]) {
    const pdfs = list.filter(isPdf);
    const read = await Promise.all(pdfs.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
    files = [...files, ...read];
  }
  const createWorker = () => new Worker(new URL('../../lib/pdf.worker.ts', import.meta.url), { type: 'module' });
  void untrack;
</script>

<svelte:window
  ondragover={(e) => { e.preventDefault(); dragging = true; }}
  ondragleave={() => (dragging = false)}
  ondrop={(e) => { e.preventDefault(); dragging = false; void add(Array.from(e.dataTransfer?.files ?? [])); }}
/>

{#snippet noticeSlot()}
  <div role="status" class="h-notice">{#if note}<p class="h-note h-note--{note.kind}">{note.text}</p>{/if}</div>
{/snippet}

<div class="scalir-tool sc-app h-app" data-harness="protect">
  <header class="h-bar">
    <h1 class="h-title">Scalir protect and clean (dev harness)</h1>
    <p class="sc-small h-totals" data-testid="totals">{bar.totals}</p>
    <div class="h-actions">
      {#if bar.secondary}<button type="button" class="sc-btn sc-btn--secondary" onclick={() => bar.secondary!.run()}>{bar.secondary.label}</button>{/if}
      {#if bar.primary}<button type="button" class="sc-btn sc-btn--primary" data-testid="bar-primary" onclick={() => bar.primary!.run()}>{bar.primary.label}</button>{/if}
    </div>
  </header>
  <div class="h-main">
    <ProtectPane
      {files} createWorker={createWorker} bind:pill bind:selected {dragging}
      onChooseFiles={() => input?.click()} onNotice={(n) => (note = n)} onBar={(b) => (bar = b)} notice={noticeSlot}
    />
  </div>
  <input bind:this={input} id="harness-input" type="file" multiple accept=".pdf,application/pdf" hidden
    onchange={(e) => { void add(Array.from(e.currentTarget.files ?? [])); e.currentTarget.value = ''; }} />
</div>

<style>
  .h-app { display: flex; flex-direction: column; height: 100dvh; background: var(--sc-surface-ground); }
  .h-bar { display: flex; align-items: center; gap: var(--sc-space-md); padding: var(--sc-space-xs) var(--sc-space-lg); min-height: var(--sc-topbar-height); background: var(--sc-topbar-bg); border-block-end: var(--sc-size-hairline) solid var(--sc-topbar-border); }
  .h-title { font-size: var(--sc-font-size-body); font-weight: var(--sc-font-weight-bold); margin: 0; }
  .h-totals { flex: 1 1 auto; margin: 0; text-align: end; }
  .h-actions { display: flex; gap: var(--sc-space-xs); }
  .h-main { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; }
  .h-notice:empty { display: none; }
  .h-note { margin: var(--sc-space-sm) var(--sc-space-lg) 0; padding: var(--sc-space-sm) var(--sc-space-md); border-radius: var(--sc-radius-md); background: var(--sc-surface-raised); }
  .h-note--error { background: var(--sc-notice-error-bg); color: var(--sc-notice-error-text); }
  @media (max-width: 1119px) { .h-app { height: auto; min-height: 100dvh; } }
</style>
