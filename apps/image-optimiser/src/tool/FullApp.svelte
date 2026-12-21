<script lang="ts">
  // The full app: app.scalir.org, the desktop app and the self-host image. A front end on a
  // Session (src/tool/session.svelte.ts), like the embed, laid out as a workbench: the top bar,
  // then the queue (left), before and after for the selected file (centre) and the settings as a
  // recipe (right). At 720 to 1119 px the settings drop below; under 720 px the panes stack. The
  // window is the drop target. The app owns the page, so it renders the one h1.
  // With a PDF session, the top bar's switch turns the same workbench into the PDF compressor: its
  // own queue and purpose, page 1 before and after in the centre, and no settings column. Files
  // dropped go to the tool that takes them, whichever is showing.
  import { tick, untrack, type Snippet } from 'svelte';
  import type { Session } from './session.svelte';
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
  import MobileBar from './full/MobileBar.svelte';
  import GoalPicker from './ui/GoalPicker.svelte';
  import ConvertedTracker from './ui/ConvertedTracker.svelte';
  import PdfPane from './full/PdfPane.svelte';
  import { isPdf, type PdfSession } from './pdfSession.svelte';

  interface Props {
    session: Session;
    assetBase?: string;          // where samples/ and the icons are served from, trailing slash
    host?: string;               // shown in the top bar ("app.scalir.org"); '' leaves it out
    track?: (event: string, data?: Record<string, unknown>) => void;
    banner?: Snippet;            // above the top bar (the desktop app's update notice)
    pdf?: PdfSession;            // the PDF compressor, behind the top bar's switch
    startTool?: 'images' | 'pdfs';
  }
  let { session, assetBase = './', host = '', track = () => {}, banner, pdf, startTool = 'images' }: Props = $props();

  let tool = $state<'images' | 'pdfs'>(untrack(() => (startTool === 'pdfs' && pdf ? 'pdfs' : 'images')));
  let pdfSelected = $state(0);
  function switchTool(t: 'images' | 'pdfs') {
    if (t === tool || (t === 'pdfs' && !pdf)) return;
    tool = t;
    say(null);
    // The address says which tool is open, so a reload or a link comes back to it.
    const url = new URL(location.href);
    if (t === 'pdfs') url.searchParams.set('tool', 'pdf'); else url.searchParams.delete('tool');
    history.replaceState(history.state, '', url);
  }

  ensureToolStyles();

  const MB = 1024 * 1024;

  let queue = $derived(session.queue);
  let results = $derived(session.results);
  let pdfMode = $derived(tool === 'pdfs' && !!pdf);
  let totals = $derived(pdfMode ? runningTotal(pdf!.queue, pdf!.results) : runningTotal(queue, results));
  // What the top bar and the phone's bar act on: the tool that is showing.
  let activeResults = $derived(pdfMode ? pdf!.results : results);
  let activeProcessing = $derived(pdfMode ? pdf!.processing : session.processing);
  let ready = $derived(outputs(activeResults).length);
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

  $effect(() => {
    const n = pdf?.queue.length ?? 0;
    untrack(() => { if (pdfSelected > n - 1) pdfSelected = Math.max(0, n - 1); });
  });

  // ---- Files in ----
  function add(all: File[]) {
    if (!all.length) return;
    say(null);
    // PDFs go to the PDF tool, everything else to the image tool, whichever is showing.
    const pdfs = pdf ? all.filter(isPdf) : [];
    const files = pdf ? all.filter((f) => !isPdf(f)) : all;
    if (pdfs.length) {
      if (!files.length) switchTool('pdfs');
      if (pdf!.queue.length === 0) pdfSelected = 0;
      pdf!.addFiles(pdfs).catch(() => say({ text: 'Could not read those PDFs. Try adding them again.', kind: 'error' }));
      if (files.length) say({ text: `${pdfs.length === 1 ? '1 PDF' : `${pdfs.length} PDFs`} went to the PDF tool, at the top.`, kind: 'info' });
    }
    if (!files.length) return;
    // Images dropped on the PDF tool: show the image tool, unless PDFs came too (then stay and say).
    if (tool === 'pdfs' && !pdfs.length) switchTool('images');
    else if (tool === 'pdfs') {
      say({ text: `${files.length === 1 ? '1 image' : `${files.length} images`} went to the image tool, at the top.`, kind: 'info' });
    }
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
      await downloadZip(activeResults);
    } catch {
      say({ text: 'Could not make the ZIP. Try again, or download the files one by one.', kind: 'error' });
    }
  }

  async function saveFolder() {
    try {
      const n = await saveToFolder(activeResults);
      if (n === null) return;
      say({ text: n === 1 ? 'Saved 1 file to the folder you chose.' : `Saved ${n} files to the folder you chose.`, kind: 'info' });
    } catch {
      say({ text: 'Could not save to that folder. Try Download all (ZIP) instead.', kind: 'error' });
    }
  }

  // "Clear the queue", once the visitor has confirmed it in the queue pane's dialog.
  function clearQueue() {
    if (pdfMode) { pdf!.reset(); pdfSelected = 0; say(null); return; }
    session.reset();
    selected = 0;
    picked = false;
    say(null);
  }

  // ---- Queue and compare ----
  // compare-opened counts a visitor choosing another image (a click, Enter or Space), not each
  // step of Up and Down through the list.
  // A visitor who has not chosen a file lands on one that worked: when a run ends with the shown
  // file failed (broken files sort first in a folder), the first good one is shown instead.
  let picked = false;
  $effect(() => {
    if (picked || !results.length) return;
    const cur = untrack(() => selected);
    if (results[cur] && results[cur]!.status !== 'ok') {
      const ok = results.findIndex((r) => r && r.status === 'ok' && r.outBytes);
      if (ok >= 0) untrack(() => { selected = ok; });
    }
  });

  function select(i: number, how: { click: boolean; pointer: boolean }) {
    if (i === selected) return;
    selected = i;
    picked = true;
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
  let finished = $derived(!activeProcessing && totals.count > 0 && totals.done === totals.count);
  let announce = $derived(
    finished ? `${statusLine(totals, false, pdfMode ? { one: 'PDF', many: 'PDFs' } : undefined)}. ${fmtTotal(totals.before)} to ${fmtTotal(totals.after)}.` : '',
  );

  let empty = $derived(pdfMode ? pdf!.queue.length === 0 : queue.length === 0);

  // ---- Phone: settings in a sheet ----
  // Under 720 px the settings are not a column but a sheet that rises from the foot of the screen,
  // opened from the fixed action bar; the purpose pills stay on the page, since the purpose is the
  // one decision most visitors make.
  let stacked = $state(false);
  $effect(() => {
    const mq = matchMedia('(max-width: 719px)');
    stacked = mq.matches;
    const on = () => (stacked = mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });
  let sheet: HTMLDialogElement | undefined = $state();
  const openSheet = () => sheet?.showModal();
  // A press on the backdrop (the dialog element itself, outside its box) closes it.
  const onSheetClick = (e: MouseEvent) => { if (e.target === sheet) sheet?.close(); };
</script>

{#snippet noticeSlot()}
  <div role="status" class="sc-notice-slot">
    {#if notices.current}
      {@const n = notices.current}
      <div class="sc-notice sc-notice--{n.kind}">
        {#if n.kind !== 'info'}<Icon name="alert" class="sc-notice-icon" />{/if}
        <p>{n.text}</p>
      </div>
    {/if}
  </div>
{/snippet}

<div class="scalir-tool sc-app" class:sc-app--empty={empty} class:sc-app--pdf={pdfMode}>
  {@render banner?.()}

  <TopBar
    {assetBase}
    {host}
    {totals}
    processing={activeProcessing}
    canDownload={!activeProcessing && ready > 0}
    canSaveFolder={canPickFolder}
    onSaveFolder={saveFolder}
    onDownloadAll={downloadAll}
    {tool}
    onTool={pdf ? switchTool : undefined}
  />

  <!-- The one decision that matters comes first, above the work, whatever the screen. -->
  <section class="sc-purpose" aria-label="Purpose">
    {#if pdfMode}
      <GoalPicker pdf={{ goal: pdf!.goal, onPick: (id) => pdf!.setGoal(id) }} />
    {:else}
      <GoalPicker opts={session.opts} onPick={(id) => session.setGoal(id)} />
    {/if}
  </section>

  <main class="sc-panes">
    {#if pdfMode}
      <QueuePane
        queue={pdf!.queue}
        results={pdf!.results}
        processing={pdf!.processing}
        selected={pdfSelected}
        onSelect={(i) => (pdfSelected = i)}
        onAddFiles={chooseFiles}
        onStop={() => pdf!.cancel()}
        onClear={clearQueue}
        noun={{ one: 'PDF', many: 'PDFs' }}
      />
      <PdfPane
        pdf={pdf!}
        index={pdfSelected}
        dragging={drop.dragging}
        canPickFolder={false}
        onChooseFiles={chooseFiles}
        onChooseFolder={() => {}}
        onDownload={(i) => downloadResult(pdf!.results[i])}
        notice={noticeSlot}
        bind:heading={compareHeading}
      />
    {:else}
      <QueuePane
        {queue}
        {results}
        processing={session.processing}
        {selected}
        onSelect={select}
        onAddFiles={chooseFiles}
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
        notice={noticeSlot}
      />

      {#if !stacked}
        <SettingsPane {session} {example} count={queue.length} {track} />
      {/if}
    {/if}
  </main>

  {#if stacked}
    {#if !pdfMode}<div class="sc-foot"><ConvertedTracker /></div>{/if}
    <MobileBar
      hasFiles={!empty}
      canDownload={!activeProcessing && ready > 0}
      canSaveFolder={canPickFolder}
      onSettings={pdfMode ? undefined : openSheet}
      onSaveFolder={saveFolder}
      onDownloadAll={downloadAll}
    />
    {#if !pdfMode}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
      <dialog class="sc-sheet" bind:this={sheet} aria-label="Settings" onclick={onSheetClick}>
        <SettingsPane {session} {example} count={queue.length} {track} onClose={() => sheet?.close()} />
      </dialog>
    {/if}
  {/if}

  <input
    bind:this={fileInput}
    class="sc-file-input"
    type="file"
    multiple
    accept={pdfMode ? '.pdf,application/pdf' : (pdf ? `${ACCEPT},.pdf,application/pdf` : ACCEPT)}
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
    display: grid; grid-template-columns: calc(var(--sc-space-3xl) * 5) minmax(0, 1fr) calc(var(--sc-space-3xl) * 5 + var(--sc-space-xl) + var(--sc-space-xs) + var(--sc-space-lg));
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
  .sc-foot { padding: var(--sc-space-md); }

  /* The purpose band: question, pills and the recipe in one row where there is room. */
  .sc-purpose {
    padding: var(--sc-space-sm) var(--sc-space-lg);
    background: var(--sc-surface-sunken);
    border-block-end: var(--sc-size-hairline) solid var(--sc-pane-border);
  }
  .sc-purpose :global(.sc-goals) { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-xs) var(--sc-space-lg); }
  .sc-purpose :global(.sc-goals .sc-question) { margin: 0; font-size: var(--sc-font-size-body); font-weight: var(--sc-font-weight-bold); }
  .sc-purpose :global(.sc-goals .sc-recipe) { margin: 0; }

  /* The PDF tool has no settings column (the narrower layouts below set their own columns). */
  @media (min-width: 1120px) {
    .sc-app--pdf .sc-panes { grid-template-columns: calc(var(--sc-space-3xl) * 5) minmax(0, 1fr); }
    .sc-app--pdf.sc-app--empty .sc-panes { grid-template-columns: minmax(0, 1fr); }
  }

  /* Nothing added yet: the drop zone is the page, so the queue column is not there to be empty. */
  .sc-app--empty :global(.sc-pane--queue) { display: none; }
  .sc-app--empty .sc-panes { grid-template-columns: minmax(0, 1fr) calc(var(--sc-space-3xl) * 5 + var(--sc-space-xl) + var(--sc-space-xs) + var(--sc-space-lg)); }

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
  .sc-notice--warn :global(.sc-notice-icon) { color: var(--sc-notice-warn-icon); }
  .sc-notice--error :global(.sc-notice-icon) { color: var(--sc-notice-error-icon); }

  /* Two columns: queue and compare side by side, the settings below both; the page scrolls. */
  @media (max-width: 1119px) {
    .sc-app { height: auto; min-height: 100dvh; }
    .sc-app--empty .sc-panes { grid-template-columns: minmax(0, 1fr); }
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
    .sc-purpose { padding-inline: var(--sc-space-md); }
    /* With files on screen the recipe's numbers are in the settings sheet; the pills stay. */
    .sc-purpose :global(.sc-recipe) { display: none; }
    .sc-app { padding-block-end: calc(var(--sc-size-control-lg) + var(--sc-space-xl)); }
    :global(html) { scroll-padding-block-end: calc(var(--sc-size-control-lg) + var(--sc-space-xl)); }
    .sc-panes { grid-template-columns: minmax(0, 1fr); }
    /* The photo comes before the list: it is the result, and a tap on a row brings it back into view.
       The list shows about four rows (the half row says "scroll") and the rest scrolls inside it. */
    .sc-app :global(.sc-pane--queue .sc-qlist) { max-height: calc(var(--sc-space-3xl) * 4 + var(--sc-space-lg)); overflow-y: auto; overscroll-behavior: contain; }
    .sc-app :global(.sc-pane--queue) { border-inline-end: 0; border-block-start: var(--sc-size-hairline) solid var(--sc-pane-border); }
    .sc-app :global(.sc-pane--compare) { order: -1; border-block-start: 0; }
  }

  /* The settings sheet (phone): rises from the foot, as tall as it needs up to most of the screen. */
  .sc-sheet {
    position: fixed; inset: auto 0 0 0; margin: 0; width: 100%; max-width: none; max-height: 88dvh;
    padding: 0; border: 0; border-block-start: var(--sc-size-hairline) solid var(--sc-pane-border);
    border-radius: var(--sc-radius-xl) var(--sc-radius-xl) 0 0;
    background: var(--sc-pane-bg); color: var(--sc-text-primary); overflow-y: auto;
  }
  .sc-sheet::backdrop { background: color-mix(in srgb, var(--sc-surface-ground) 85%, transparent); }
  .sc-sheet :global(.sc-pane--settings) { border: 0; }
  /* Done stays in reach however far the groups are opened. */
  .sc-sheet :global(.sc-pane-head) { position: sticky; inset-block-start: 0; z-index: 1; background: var(--sc-pane-bg); }
</style>
