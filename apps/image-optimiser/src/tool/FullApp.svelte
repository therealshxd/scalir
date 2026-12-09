<script lang="ts">
  // The full app: app.scalir.org, the desktop app and the self-host image. A front end on a
  // Session (src/tool/session.svelte.ts), like the embed, laid out as a workbench: the top bar,
  // then the queue (left), before and after for the selected file (centre) and the settings as a
  // recipe (right). At 720 to 1119 px the settings drop below; under 720 px the panes stack. The
  // window is the drop target. The app owns the page, so it renders the one h1.
  import { tick, untrack, type Snippet } from 'svelte';
  import type { QueueSnapshot, Session } from './session.svelte';
  import type { Options, OptimiseResult } from '../core/types';
  import { loadSamples } from './samples';
  import { ACCEPT, canPickFolder, pickFolderImages, downloadResult, downloadZip, saveToFolder, outputs } from './files';
  import { useDocumentDrop } from './drop.svelte';
  import { createNotices } from './notice.svelte';
  import { fmtTotal, runningTotal, statusLine } from './ui/format';
  import Icon from './ui/Icon.svelte';
  import { ensureToolStyles } from './ui/styles';
  import TopBar from './full/TopBar.svelte';
  import QueuePane from './full/QueuePane.svelte';
  import ComparePane from './full/ComparePane.svelte';
  import SettingsPane from './full/SettingsPane.svelte';

  interface Props {
    session: Session;
    assetBase?: string;          // where samples/ and the icons are served from, trailing slash
    host?: string;               // shown in the top bar ("app.scalir.org"); '' leaves it out
    track?: (event: string, data?: Record<string, unknown>) => void;
    banner?: Snippet;            // above the top bar (the desktop app's update notice)
  }
  let { session, assetBase = './', host = '', track = () => {}, banner }: Props = $props();

  ensureToolStyles();

  const MB = 1024 * 1024;

  let queue = $derived(session.queue);
  let results = $derived(session.results);
  let totals = $derived(runningTotal(queue, results));
  let ready = $derived(outputs(results).length);
  let selected = $state(0);
  let loadingSamples = $state(false);
  let fileInput: HTMLInputElement | undefined = $state();
  let compareHeading: HTMLElement | undefined = $state();

  const notices = createNotices(untrack(() => session));
  const say = notices.say;

  // Keep the selection on a file that exists.
  $effect(() => {
    const n = queue.length;
    untrack(() => { if (selected > n - 1) selected = Math.max(0, n - 1); });
  });

  // ---- Files in ----
  function add(files: File[]) {
    if (!files.length) return;
    say(null);
    const first = queue.length;
    const run = session.addFiles(files);
    notices.takeSession();
    // An empty queue shows the first new file.
    if (first === 0) selected = 0;
    run.catch(() => say({ text: 'Could not read those files. Try adding them again.', kind: 'error' }));
  }

  function chooseFiles() { fileInput?.click(); }

  function onInput(e: Event) {
    const t = e.currentTarget as HTMLInputElement;
    if (t.files) add(Array.from(t.files));
    t.value = '';
  }

  async function chooseFolder() {
    let files: File[] | null;
    try {
      files = await pickFolderImages();
    } catch {
      say({ text: 'Could not open that folder. Try choosing the files instead.', kind: 'error' });
      return;
    }
    if (!files) return;
    if (!files.length) {
      say({ text: 'No images in that folder. Choose one with JPG, PNG, WebP, AVIF, HEIC, GIF, TIFF or BMP files.', kind: 'warn' });
      return;
    }
    add(files);
  }

  async function trySamples() {
    track('sample-photos');
    loadingSamples = true;
    say(null);
    try {
      add(await loadSamples(assetBase));
    } catch {
      say({ text: 'Could not load the sample photos. Check your connection and try again.', kind: 'error' });
    } finally {
      loadingSamples = false;
    }
  }

  const drop = useDocumentDrop(add);

  // ---- Files out ----
  async function downloadAll() {
    try {
      await downloadZip(session.results);
    } catch {
      say({ text: 'Could not make the ZIP. Try again, or download the files one by one.', kind: 'error' });
    }
  }

  async function saveFolder() {
    try {
      const n = await saveToFolder(session.results);
      if (n === null) return;
      say({ text: n === 1 ? 'Saved 1 file to the folder you chose.' : `Saved ${n} files to the folder you chose.`, kind: 'info' });
    } catch {
      say({ text: 'Could not save to that folder. Try Download all (ZIP) instead.', kind: 'error' });
    }
  }

  // "Clear the queue" can be undone until the next file arrives or the visitor dismisses the
  // notice: Undo puts back the files, their results, any per-image quality and the selection.
  let undo: { snap: QueueSnapshot; selected: number } | null = null;
  let undoButton: HTMLButtonElement | undefined = $state();

  async function clearQueue() {
    const snap = session.snapshot();
    undo = { snap, selected };
    session.reset();
    selected = 0;
    say({ text: 'Queue cleared.', kind: 'info', action: { text: 'Undo', run: undoClear } });
    // The button that was pressed has gone with the queue: keep the keyboard where the way back is.
    await tick();
    undoButton?.focus();
  }

  async function undoClear() {
    const u = undo;
    undo = null;
    say(null);
    if (!u || !session.restore(u.snap)) return;
    selected = Math.min(u.selected, session.queue.length - 1);
    await tick();
    document.querySelector<HTMLElement>('.sc-app .sc-qitem[aria-current="true"]')?.focus();
  }

  async function dismissNotice() {
    undo = null;
    say(null);
    await tick();
    compareHeading?.focus();
  }

  // Files from anywhere (a drop, the picker, a handover) end the chance to undo.
  $effect(() => {
    if (!queue.length) return;
    untrack(() => {
      if (!undo) return;
      undo = null;
      if (notices.current?.action?.run === undoClear) say(null);
    });
  });

  // ---- Queue and compare ----
  // compare-opened counts a visitor choosing another image (a click, Enter or Space), not each
  // step of Up and Down through the list.
  function select(i: number, how: { click: boolean; pointer: boolean }) {
    if (i === selected) return;
    selected = i;
    if (how.click) track('compare-opened');
    // Stacked panes: a tap on a row brings its before and after into view.
    const pane = document.querySelector<HTMLElement>('.sc-app .sc-pane--compare');
    if (how.pointer && pane && matchMedia('(max-width: 719px)').matches) {
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      pane.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function baseOpts(): Partial<Options> {
    const o = session.opts;
    return {
      resizeMode: o.resizeMode, maxDim: o.maxDim, targetW: o.targetW, targetH: o.targetH,
      percent: o.percent, maxBytes: Math.round(o.maxMB * MB),
      prefix: o.prefix, rename: o.rename, suffix: o.suffix, lowercase: o.lowercase, slugify: o.slugify,
      allowWebp: o.allowWebp, qualityFloor: o.qualityFloor, outputFormat: o.outputFormat,
    };
  }

  async function applyImage(i: number, r: OptimiseResult, quality: number) {
    session.commitOne(i, r);
    track('optimise-single', { quality });
    say({ text: `Saved ${session.results[i]?.outName ?? r.outName} at quality ${quality}. The others stay as they are.`, kind: 'info' });
    await tick();
    compareHeading?.focus();
  }

  let item = $derived(queue[selected]);
  let result = $derived(results[selected]);
  let example = $derived(item ? { name: item.name, outName: result?.outName || undefined, index: selected } : null);

  // ---- Announcements ----
  let finished = $derived(!session.processing && totals.count > 0 && totals.done === totals.count);
  let announce = $derived(
    finished ? `${statusLine(totals, false)}. ${fmtTotal(totals.before)} to ${fmtTotal(totals.after)}.` : '',
  );

  let empty = $derived(queue.length === 0);
</script>

<div class="scalir-tool sc-app" class:sc-app--empty={empty}>
  {@render banner?.()}
  <h1 class="sc-vh">Scalir image optimiser</h1>

  <TopBar {assetBase} {host} {totals} canDownload={!session.processing && ready > 0} onDownloadAll={downloadAll} />

  <main class="sc-panes">
    <QueuePane
      {queue}
      {results}
      processing={session.processing}
      {selected}
      canSaveFolder={canPickFolder}
      canSave={ready > 0}
      onSelect={select}
      onAddFiles={chooseFiles}
      onSaveFolder={saveFolder}
      onStop={() => session.cancel()}
      onClear={clearQueue}
    />

    <ComparePane
      {item}
      {result}
      index={selected}
      count={queue.length}
      processing={session.processing}
      baseOpts={baseOpts()}
      dragging={drop.dragging}
      {canPickFolder}
      {loadingSamples}
      onChooseFiles={chooseFiles}
      onChooseFolder={chooseFolder}
      onSamples={trySamples}
      onApply={applyImage}
      onDownload={(i) => downloadResult(session.results[i])}
      bind:heading={compareHeading}
    >
      {#snippet notice()}
        <div role="status" class="sc-notice-slot">
          {#if notices.current}
            {@const n = notices.current}
            <div class="sc-notice sc-notice--{n.kind}">
              {#if n.kind !== 'info'}<Icon name="alert" class="sc-notice-icon" />{/if}
              <p>{n.text}</p>
              {#if n.action}
                {@const act = n.action}
                <span class="sc-notice-actions">
                  <button type="button" class="sc-quiet" bind:this={undoButton} onclick={() => act.run()}>{act.text}</button>
                  <button type="button" class="sc-quiet sc-notice-close" aria-label="Dismiss" onclick={dismissNotice}><Icon name="close" /></button>
                </span>
              {/if}
            </div>
          {/if}
        </div>
      {/snippet}
    </ComparePane>

    <SettingsPane {session} {example} count={queue.length} {track} />
  </main>

  <input
    bind:this={fileInput}
    class="sc-file-input"
    type="file"
    multiple
    accept={ACCEPT}
    tabindex="-1"
    aria-hidden="true"
    onchange={onInput}
  />
  <p class="sc-vh" role="status">{announce}</p>
</div>

<style>
  /* Three panes: the app is the window's height, and each pane scrolls on its own beneath the
     top bar (which is never sticky over content). */
  .sc-app {
    display: flex; flex-direction: column;
    height: 100dvh;
    background: var(--sc-surface-ground);
  }
  .sc-panes {
    display: grid; grid-template-columns: calc(var(--sc-space-3xl) * 5) minmax(0, 1fr) calc(var(--sc-space-3xl) * 5 + var(--sc-space-xl) + var(--sc-space-xs));
    flex: 1 1 auto; min-height: 0;
  }
  .sc-panes > :global(.sc-pane) { min-width: 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; }

  .sc-app :global(.sc-pane) {
    background: var(--sc-pane-bg);
    scrollbar-width: thin;
    scrollbar-color: var(--sc-border-subtle) var(--sc-surface-sunken);
  }
  .sc-app :global(.sc-pane--compare) {
    background: var(--sc-surface-ground);
    container: sc-tool / inline-size;
  }
  .sc-app :global(.sc-pane--settings) { container: sc-tool / inline-size; }
  .sc-app :global(.sc-pane--queue) { border-inline-end: var(--sc-size-hairline) solid var(--sc-pane-border); }
  .sc-app :global(.sc-pane--settings) { border-inline-start: var(--sc-size-hairline) solid var(--sc-pane-border); }
  .sc-app :global(.sc-pane-head) {
    display: flex; align-items: center; justify-content: space-between; gap: var(--sc-space-sm);
    height: var(--sc-pane-header-height);
    padding-inline: var(--sc-space-md);
    border-block-end: var(--sc-size-hairline) solid var(--sc-pane-border);
  }
  .sc-app :global(.sc-pane-head h2) {
    font-size: var(--sc-font-size-body); font-weight: var(--sc-font-weight-bold);
    line-height: var(--sc-font-leading-snug);
  }
  .sc-app :global(.sc-pane--queue .sc-pane-body) { padding: var(--sc-space-sm); }

  .sc-file-input { display: none; }

  .sc-notice-slot:empty { display: none; }
  .sc-notice {
    display: flex; align-items: flex-start; gap: var(--sc-space-sm);
    padding: var(--sc-space-sm) var(--sc-space-md);
    border-radius: var(--sc-radius-md);
  }
  .sc-notice--warn { background: var(--sc-notice-warn-bg); color: var(--sc-notice-warn-text); }
  .sc-notice--error { background: var(--sc-notice-error-bg); color: var(--sc-notice-error-text); }
  .sc-notice--info { background: var(--sc-surface-raised); color: var(--sc-text-primary); }
  .sc-notice :global(.sc-notice-icon) { margin-block-start: var(--sc-space-3xs); }
  .sc-notice:has(.sc-notice-actions) { align-items: center; padding-block: 0; }
  .sc-notice-actions { display: flex; align-items: center; gap: var(--sc-space-2xs); margin-inline-start: auto; }
  .sc-notice-close { justify-content: center; min-width: var(--sc-size-control-md); color: var(--sc-text-muted); }
  .sc-notice--warn :global(.sc-notice-icon) { color: var(--sc-notice-warn-icon); }
  .sc-notice--error :global(.sc-notice-icon) { color: var(--sc-notice-error-icon); }

  /* Two columns: queue and compare side by side, the settings below both; the page scrolls. */
  @media (max-width: 1119px) {
    .sc-app { height: auto; min-height: 100dvh; }
    .sc-panes { grid-template-columns: calc(var(--sc-space-3xl) * 4 + var(--sc-space-lg)) minmax(0, 1fr); align-items: start; }
    .sc-panes > :global(.sc-pane) { overflow: visible; }
    .sc-app :global(.sc-pane--queue) { align-self: stretch; }
    .sc-app :global(.sc-pane--settings) {
      grid-column: 1 / -1;
      border-inline-start: 0;
      border-block-start: var(--sc-size-hairline) solid var(--sc-pane-border);
    }
  }
  /* Stacked: queue, compare, settings; with nothing added yet the drop zone comes first. */
  @media (max-width: 719px) {
    .sc-panes { grid-template-columns: minmax(0, 1fr); }
    .sc-app :global(.sc-pane--queue) { border-inline-end: 0; }
    .sc-app :global(.sc-pane--compare) { border-block-start: var(--sc-size-hairline) solid var(--sc-pane-border); }
    .sc-app--empty :global(.sc-pane--compare) { order: -1; border-block-start: 0; }
    .sc-app--empty :global(.sc-pane--queue) { border-block-start: var(--sc-size-hairline) solid var(--sc-pane-border); }
  }
</style>
