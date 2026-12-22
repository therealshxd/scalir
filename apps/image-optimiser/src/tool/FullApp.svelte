<script lang="ts">
  // The full app: app.scalir.org, the desktop app and the self-host image. A front end on a
  // Session (src/tool/session.svelte.ts), like the embed, laid out as a workbench: the top bar,
  // then the queue (left), before and after for the selected file (centre) and the settings as a
  // recipe (right). At 720 to 1119 px the settings drop below; under 720 px the panes stack. The
  // window is the drop target. The app owns the page, so it renders the one h1.
  // With a PDF session, the top bar's switch turns the same workbench into the PDF compressor: its
  // own queue and purpose, page 1 before and after in the centre, and no settings column. Files
  // dropped go to the tool that takes them, whichever is showing.
  // The PDF side has three jobs behind a switch in the purpose band: Make smaller (the compressor),
  // Organise pages (merge, reorder, rotate, delete, extract, split, PDF to images) and Protect and
  // clean (not built yet). The address says which: ?tool=pdf&job=smaller|pages|protect.
  import { tick, untrack, type Snippet } from 'svelte';
  import type { Session } from './session.svelte';
  import type { Options, OptimiseResult } from '../core/types';
  import { loadSamples } from './samples';
  import { ACCEPT, canPickFolder, pickFolderImages, downloadResult, downloadZip, saveToFolder, outputs } from './files';
  import { useDocumentDrop } from './drop.svelte';
  import { createNotices } from './notice.svelte';
  import { fmtBytes, fmtTotal, runningTotal, statusLine } from './ui/format';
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
  import type { PagesSession, OutFile, ImageSettings } from './pagesSession.svelte';
  import type { PageImageFormat } from '../pdf/images';
  import { type Job, JOBS } from './jobs';
  import { pagesWord } from './pagesModel';
  import JobSwitch from './full/JobSwitch.svelte';
  import PagesPane from './pages/PagesPane.svelte';
  import ProtectPlaceholder from './full/ProtectPlaceholder.svelte';

  interface Props {
    session: Session;
    assetBase?: string;          // where samples/ and the icons are served from, trailing slash
    host?: string;               // shown in the top bar ("app.scalir.org"); '' leaves it out
    track?: (event: string, data?: Record<string, unknown>) => void;
    banner?: Snippet;            // above the top bar (the desktop app's update notice)
    pdf?: PdfSession;            // the PDF compressor, behind the top bar's switch
    pages?: PagesSession;        // Organise pages, the PDF side's second job
    startTool?: 'images' | 'pdfs';
    startJob?: Job;
  }
  let { session, assetBase = './', host = '', track = () => {}, banner, pdf, pages, startTool = 'images', startJob = 'smaller' }: Props = $props();

  let tool = $state<'images' | 'pdfs'>(untrack(() => (startTool === 'pdfs' && pdf ? 'pdfs' : 'images')));
  let pdfSelected = $state(0);
  let job = $state<Job>(untrack(() => (pages ? startJob : startJob === 'pages' ? 'smaller' : startJob)));
  function writeAddress() {
    // The address says which tool and job are open, so a reload or a link comes back to them.
    const url = new URL(location.href);
    if (tool === 'pdfs') { url.searchParams.set('tool', 'pdf'); url.searchParams.set('job', job); }
    else { url.searchParams.delete('tool'); url.searchParams.delete('job'); }
    history.replaceState(history.state, '', url);
  }
  function switchTool(t: 'images' | 'pdfs') {
    if (t === tool || (t === 'pdfs' && !pdf)) return;
    tool = t;
    say(null);
    writeAddress();
    if (t === 'pdfs' && job === 'pages') void importFromSmaller();
  }

  // Files added in Make smaller also go to Organise pages, once, the first time it is opened after
  // they arrived: `considered` counts how many of the compressor's queue it has already seen.
  let considered = 0;
  async function importFromSmaller() {
    if (!pdf || !pages) return;
    const q = pdf.queue;
    const from = Math.min(considered, q.length);
    considered = q.length;
    const fresh = q.slice(from).filter((f) => f.bytes.length > 0);
    if (fresh.length) await pages.addBytes(fresh.map((f) => ({ name: f.name, bytes: f.bytes })));
  }
  function setJob(j: Job) {
    if (j === job) return;
    job = j;
    say(null);
    writeAddress();
    if (j === 'pages') void importFromSmaller();
  }

  ensureToolStyles();

  const MB = 1024 * 1024;

  let queue = $derived(session.queue);
  let results = $derived(session.results);
  let pdfMode = $derived(tool === 'pdfs' && !!pdf);
  let pagesMode = $derived(pdfMode && job === 'pages' && !!pages);
  let protectMode = $derived(pdfMode && job === 'protect');
  let totals = $derived(pagesMode
    ? { before: 0, after: 0, pct: 0, failed: 0, done: pages!.progress?.done ?? 0, count: pages!.progress?.of ?? 0 }
    : pdfMode ? runningTotal(pdf!.queue, pdf!.results) : runningTotal(queue, results));
  // What the top bar and the phone's bar act on: the tool that is showing.
  let activeResults = $derived(pdfMode ? pdf!.results : results);
  let activeProcessing = $derived(pagesMode ? pages!.building : pdfMode ? pdf!.processing : session.processing);
  let ready = $derived(outputs(activeResults).length);
  // Organise pages has its own totals line and its own primary action.
  let pageCount = $derived(pages?.items.length ?? 0);
  let canDownload = $derived(pagesMode ? !pages!.building && !pages!.reading && pages!.scopedCount > 0 : !activeProcessing && ready > 0);
  let totalsText = $derived(pagesMode && pageCount ? `${pagesWord(pageCount)} in ${pages!.fileCount === 1 ? '1 file' : `${pages!.fileCount} files`}` : undefined);
  let primaryLabel = $derived.by(() => {
    if (!pagesMode) return undefined;
    if (pages!.building) return pages!.saveAs === 'images' ? 'Making the images…' : 'Making the PDF…';
    if (pages!.saveAs === 'images') return 'Download images (ZIP)';
    if (pages!.saveAs === 'several' && pages!.parts.length > 1) return `Download ${pages!.parts.length} PDFs (ZIP)`;
    return 'Download PDF';
  });
  let markedFile = $state<number | null>(null);
  let pagesHeading: HTMLElement | undefined = $state();
  let selected = $state(0);
  let loadingSamples = $state(false);
  let fileInput: HTMLInputElement | undefined = $state();
  let compareHeading: HTMLElement | undefined = $state();

  const notices = createNotices(untrack(() => session));
  const say = notices.say;
  let spoken = $state('');
  // Organise pages speaks through the notice slot and the live region of this window.
  $effect(() => { pages?.bind({ say: (n) => say(n), announce: (t) => { spoken = ''; queueMicrotask(() => (spoken = t)); } }); });

  // Keep the selection on a file that exists.
  $effect(() => {
    const n = queue.length;
    untrack(() => { if (selected > n - 1) selected = Math.max(0, n - 1); });
  });

  $effect(() => {
    const n = pdf?.queue.length ?? 0;
    untrack(() => { if (pdfSelected > n - 1) pdfSelected = Math.max(0, n - 1); if (considered > n) considered = n; });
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
      if (job === 'pages' && pages) {
        // Organise pages lays every PDF out as one document.
        pages!.addFiles(pdfs).catch(() => say({ text: 'Could not read those PDFs. Try adding them again.', kind: 'error' }));
      } else {
        if (pdf!.queue.length === 0) pdfSelected = 0;
        pdf!.addFiles(pdfs).catch(() => say({ text: 'Could not read those PDFs. Try adding them again.', kind: 'error' }));
        if (job === 'protect') say({ text: `${pdfs.length === 1 ? '1 PDF' : `${pdfs.length} PDFs`} added to Make smaller. Protect and clean arrives in the next update.`, kind: 'info' });
        else if (pdfs.length >= 2 && pages && !files.length) {
          // The one cross-job promotion: on a drop, never a permanent banner.
          say({
            text: `${pdfs.length} PDFs added. Want one file instead?`, kind: 'info',
            actions: [{ label: 'Put them together in Organise pages', run: () => setJob('pages') }],
          });
        }
      }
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
    if (pagesMode) return void savePages('download');
    try {
      await downloadZip(activeResults);
    } catch {
      say({ text: 'Could not make the ZIP. Try again, or download the files one by one.', kind: 'error' });
    }
  }

  async function saveFolder() {
    if (pagesMode) return void savePages('folder');
    try {
      const n = await saveToFolder(activeResults);
      if (n === null) return;
      say({ text: n === 1 ? 'Saved 1 file to the folder you chose.' : `Saved ${n} files to the folder you chose.`, kind: 'info' });
    } catch {
      say({ text: 'Could not save to that folder. Try Download all (ZIP) instead.', kind: 'error' });
    }
  }

  // Organise pages: the settings of the Images tab say how a page becomes a picture. Auto and AVIF
  // are not offered for pages, so they save JPG. The size is the goal's longest side.
  function imageSettings(): ImageSettings {
    const f = session.opts.outputFormat;
    const format: PageImageFormat = f === 'png' || f === 'webp' ? f : 'jpeg';
    const d = session.opts.maxDim;
    return { format, longestSide: d > 0 && d < 100_000 ? d : null, quality: 85 };
  }

  /** Makes the file or files and hands them over: a download, or a folder. Edits wait meanwhile. */
  async function savePages(how: 'download' | 'folder') {
    if (!pages || pages.building) return;
    say(null);
    const out = await pages.build(imageSettings());
    if (!out.ok) {
      say({ text: `Could not make the file. ${out.message} Your pages are as you left them.`, kind: 'error', actions: [{ label: 'Try again', run: () => void savePages(how) }] });
      return;
    }
    try {
      if (how === 'folder') {
        const n = await saveToFolder(out.files);
        if (n === null) return;
      } else if (out.files.length === 1 && pages.saveAs !== 'images') downloadResult(out.files[0]);
      else await downloadZip(out.files, out.zipName);
    } catch {
      say({ text: 'Could not save the file. Your pages are as you left them. Try again.', kind: 'error', actions: [{ label: 'Try again', run: () => void savePages(how) }] });
      return;
    }
    pages.markSaved();
    track('pdf-pages-saved', { as: pages.saveAs, pages: out.pages });
    const named = out.files.length === 1 ? out.files[0].outName : `${out.files.length} files`;
    const asPdfs = pages.saveAs !== 'images';
    say({
      text: `Saved ${named}, ${pagesWord(out.pages)}, ${fmtBytes(out.bytes)}.${out.failedPages ? ` ${pagesWord(out.failedPages)} could not be drawn.` : ''}${out.lost.length && !out.failedPages ? ` ${out.lost.length === 1 ? 'One thing' : `${out.lost.length} things`} could not be kept: see Result.` : ''}`,
      kind: 'info',
      actions: [
        ...(asPdfs ? [{ label: 'Make it smaller', run: () => void makeSmaller(out.files) }] : []),
        { label: 'Keep editing', run: () => say(null) },
      ],
    });
    spoken = '';
    queueMicrotask(() => (spoken = `Saved ${named}, ${pagesWord(out.pages)}, ${fmtBytes(out.bytes)}.`));
  }

  /** After a download: the saved PDFs join the compressor's list, as new files. */
  async function makeSmaller(files: OutFile[]) {
    if (!pdf) return;
    say(null);
    await pdf.addFiles(files.map((f) => new File([f.outBytes as BlobPart], f.outName, { type: 'application/pdf' }))).catch(() => {});
    considered = pdf.queue.length;
    pdfSelected = Math.max(0, pdf.queue.length - files.length);
    setJob('smaller');
  }

  // ---- Leave this page? ----
  // Only while there are page edits that have not been saved: not after a clean download, and not
  // for files that were only added. The desktop app asks the same through its window's close event.
  $effect(() => {
    if (!pages?.dirty) return;
    const on = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', on);
    return () => window.removeEventListener('beforeunload', on);
  });
  $effect(() => {
    if (!pages?.dirty || !('__TAURI_INTERNALS__' in window)) return;
    let live = true;
    let off: (() => void) | undefined;
    (async () => {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const win = getCurrentWindow();
      const un = await win.onCloseRequested((e) => {
        if (!pages.dirty) return;
        e.preventDefault();
        say({
          text: 'You have changes to your pages that are not saved. Close anyway?', kind: 'warn',
          actions: [{ label: 'Close anyway', run: () => void win.destroy() }, { label: 'Keep editing', run: () => say(null) }],
        });
      });
      if (live) off = un; else un();
    })().catch(() => {});
    return () => { live = false; off?.(); };
  });

  // "Clear the queue", once the visitor has confirmed it in the queue pane's dialog.
  function clearQueue() {
    if (pagesMode) { pages!.reset(); say(null); return; }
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
  let finished = $derived(!pagesMode && !activeProcessing && totals.count > 0 && totals.done === totals.count);
  let announce = $derived(
    pagesMode ? spoken : finished ? `${statusLine(totals, false, pdfMode ? { one: 'PDF', many: 'PDFs' } : undefined)}. ${fmtTotal(totals.before)} to ${fmtTotal(totals.after)}.` : '',
  );

  let empty = $derived(pagesMode ? pages!.files.length === 0 && !pages!.reading : protectMode ? false : pdfMode ? pdf!.queue.length === 0 : queue.length === 0);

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
        {#if n.actions}
          <span class="sc-notice-actions">
            {#each n.actions as a (a.label)}<button type="button" class="sc-quiet" onclick={a.run}>{a.label}</button>{/each}
          </span>
        {/if}
      </div>
    {/if}
  </div>
{/snippet}

<div class="scalir-tool sc-app" class:sc-app--empty={empty} class:sc-app--pdf={pdfMode} class:sc-app--protect={protectMode}>
  {@render banner?.()}

  <TopBar
    {assetBase}
    {host}
    {totals}
    processing={activeProcessing}
    {canDownload}
    canSaveFolder={canPickFolder && !protectMode}
    onSaveFolder={saveFolder}
    onDownloadAll={downloadAll}
    {tool}
    onTool={pdf ? switchTool : undefined}
    job={pdfMode ? job : 'smaller'}
    {primaryLabel}
    primaryHidden={protectMode}
    {totalsText}
    runLabel={pagesMode ? 'Making your file' : undefined}
  />

  <!-- The one decision that matters comes first, above the work, whatever the screen. -->
  <section class="sc-purpose" class:sc-purpose--jobs={pdfMode} aria-label="Purpose">
    {#if pdfMode}
      <div class="sc-purpose-jobs"><JobSwitch {job} onPick={setJob} /></div>
    {/if}
    {#if pagesMode}
      <p class="sc-purpose-line">{pages!.items.length
        ? `${pages!.summary}. ${pages!.selected.size ? `${pages!.selected.size} selected.` : 'Select pages to rotate, delete or save only those.'}`
        : 'Drag pages to reorder. Select pages to rotate, delete or save only those.'}</p>
    {:else if protectMode}
      <p class="sc-purpose-line">Add or remove a password, redact words and remove hidden details.</p>
    {:else if pdfMode}
      <GoalPicker pdf={{ goal: pdf!.goal, onPick: (id) => pdf!.setGoal(id) }} />
    {:else}
      <GoalPicker opts={session.opts} onPick={(id) => session.setGoal(id)} />
    {/if}
  </section>

  <main class="sc-panes">
    {#if protectMode}
      <ProtectPlaceholder notice={noticeSlot} />
    {:else if pagesMode}
      <QueuePane
        queue={[]}
        results={[]}
        processing={false}
        selected={-1}
        onSelect={() => {}}
        onAddFiles={chooseFiles}
        onStop={() => {}}
        onClear={clearQueue}
        noun={{ one: 'PDF', many: 'PDFs' }}
        heading="Files"
        onRemove={(id) => pages!.removeFile(id)}
        onHover={(id) => (markedFile = id)}
        rows={pages!.files.map((f) => ({
          id: f.id, name: f.name, bytes: new Uint8Array(0),
          line: f.status === 'ok' ? `${pagesWord(f.pages)}, ${fmtBytes(f.size)}` : fmtBytes(f.size),
          kind: f.status === 'ok' ? 'ok' : f.status === 'reading' ? 'working' : 'error',
          word: f.status === 'password' || f.status === 'wrong-password' ? 'Needs its password' : f.status === 'locked' ? 'Locked by its author' : f.status === 'signed' ? 'Signed' : f.status === 'toobig' || f.status === 'toomany' ? 'Too big' : 'Could not read',
        }))}
      />
      <PagesPane
        pages={pages!}
        opts={session.opts}
        onGoal={(g) => session.setGoal(g)}
        onFormat={(f) => session.setFormat(f)}
        dragging={drop.dragging}
        onChooseFiles={chooseFiles}
        notice={noticeSlot}
        {markedFile}
        bind:heading={pagesHeading}
      />
    {:else if pdfMode}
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
    {#if !protectMode && !(pagesMode && pages!.selected.size)}
      <MobileBar
        hasFiles={!empty}
        {canDownload}
        canSaveFolder={canPickFolder}
        onSettings={pdfMode ? undefined : openSheet}
        onSaveFolder={saveFolder}
        onDownloadAll={downloadAll}
        {primaryLabel}
      />
    {/if}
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

  /* The PDF side's purpose band: the job switch first, then the job's own line or pills. */
  .sc-purpose--jobs { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-xs) var(--sc-space-lg); }
  .sc-purpose-line { margin: 0; color: var(--sc-text-muted); text-wrap: pretty; flex: 1 1 18rem; }
  .sc-purpose-jobs { min-width: 0; }
  .sc-app--protect .sc-panes { grid-template-columns: minmax(0, 1fr); }
  @media (max-width: 559px) { .sc-purpose-jobs { flex: 1 1 100%; } .sc-purpose-jobs :global(.sc-jobs) { width: 100%; } }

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
  .sc-notice p { margin: 0; flex: 1 1 auto; min-width: 0; text-wrap: pretty; }
  .sc-notice-actions { display: inline-flex; flex-wrap: wrap; gap: 0 var(--sc-space-md); margin-inline-start: auto; }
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
