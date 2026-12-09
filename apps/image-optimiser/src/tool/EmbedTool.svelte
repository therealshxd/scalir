<script lang="ts">
  // The embed: the tool section at the top of every scalir.org landing page. It is a front end on
  // a Session (src/tool/session.svelte.ts), which owns the queue, the settings and the runs; this
  // component only shows them and passes the visitor's choices back. It makes no assumption about
  // the page around it: styles are scoped under .scalir-tool, it renders no h1, and the only
  // page-wide thing it does is listen for files dropped anywhere while it is mounted.
  import { tick } from 'svelte';
  import type { Session } from './session.svelte';
  import type { GoalId } from '../core/goals';
  import type { Options, OptimiseResult, OutputFormat } from '../core/types';
  import type { UiOpts } from '../lib/persist';
  import { SUPPORTED_EXT, extOf } from '../core/rules';
  import { loadSamples } from './samples';
  import { fullAppUrl, FULL_APP_URL } from './start';
  import Compare from '../lib/Compare.svelte';
  import GoalPicker from './ui/GoalPicker.svelte';
  import FormatPicker from './ui/FormatPicker.svelte';
  import DropZone from './ui/DropZone.svelte';
  import Results from './ui/Results.svelte';
  import FineTune from './ui/FineTune.svelte';
  import Icon from './ui/Icon.svelte';
  import { ensureToolStyles } from './ui/styles';

  interface Props {
    session: Session;
    showFullApp: boolean;
    onOpenFullApp: () => void;
    assetBase: string;                 // where samples/ is served from, with a trailing slash
    anchor?: string;                   // the root element's id (default 'tool')
    fullAppBase?: string;              // the full app's URL (default FULL_APP_URL)
    track?: (event: string, data?: Record<string, unknown>) => void;
  }
  let {
    session, showFullApp, onOpenFullApp, assetBase,
    anchor = 'tool', fullAppBase = FULL_APP_URL, track = () => {},
  }: Props = $props();

  ensureToolStyles();

  const uid = $props.id();
  const fineId = `${uid}-fine`;
  const ACCEPT = ['image/*', ...SUPPORTED_EXT.map((e) => `.${e}`)].join(',');
  const MB = 1024 * 1024;

  type DirHandle = {
    values(): AsyncIterable<{ kind: string; name: string; getFile(): Promise<File> }>;
    getFileHandle(name: string, o: { create: boolean }): Promise<{
      createWritable(): Promise<{ write(d: BlobPart): Promise<void>; close(): Promise<void> }>;
    }>;
  };
  type PickerWindow = Window & { showDirectoryPicker?: (o?: { mode?: string }) => Promise<DirHandle> };
  const canPickFolder = typeof window !== 'undefined' && 'showDirectoryPicker' in window;

  let opts = $derived(session.opts);
  let hasFiles = $derived(session.queue.length > 0);
  let fineOpen = $state(false);
  let dragging = $state(false);
  let loadingSamples = $state(false);
  // Messages from this component (folder, samples, saving). The session has its own (ignored
  // files, cancelled); the newest of the two is shown.
  let uiNotice = $state<{ text: string; kind: 'info' | 'warn' | 'error' } | null>(null);
  let notice = $derived(
    session.notice ? { text: session.notice, kind: 'warn' as const } : uiNotice,
  );

  let fileInput: HTMLInputElement | undefined = $state();
  let root: HTMLElement | undefined = $state();

  let fullHref = $derived(
    fullAppUrl(fullAppBase, { goal: opts.goal ?? undefined, format: opts.outputFormat }),
  );

  // ---- Files in ----
  function add(files: File[]) {
    if (!files.length) return;
    uiNotice = null;
    session.addFiles(files).catch(() => {
      uiNotice = { text: 'Could not read those files. Try adding them again.', kind: 'error' };
    });
  }

  function chooseFiles() { fileInput?.click(); }

  function onInput(e: Event) {
    const t = e.currentTarget as HTMLInputElement;
    if (t.files) add(Array.from(t.files));
    t.value = '';
  }

  async function chooseFolder() {
    const w = window as PickerWindow;
    if (!w.showDirectoryPicker) return;
    let dir: DirHandle;
    try { dir = await w.showDirectoryPicker(); } catch { return; } // cancelled
    const files: File[] = [];
    try {
      for await (const entry of dir.values()) {
        if (entry.kind === 'file' && SUPPORTED_EXT.includes(extOf(entry.name))) files.push(await entry.getFile());
      }
    } catch {
      uiNotice = { text: 'Could not open that folder. Try choosing the files instead.', kind: 'error' };
      return;
    }
    if (!files.length) {
      uiNotice = {
        text: 'No images in that folder. Choose one with JPG, PNG, WebP, AVIF, HEIC, GIF, TIFF or BMP files.',
        kind: 'warn',
      };
      return;
    }
    add(files);
  }

  async function trySamples() {
    track('sample-photos');
    loadingSamples = true;
    uiNotice = null;
    try {
      add(await loadSamples(assetBase));
    } catch {
      uiNotice = { text: 'Could not load the sample photos. Check your connection and try again.', kind: 'error' };
    } finally {
      loadingSamples = false;
    }
  }

  // Drop anywhere on the page. Only file drags are taken; a drop another script already handled
  // (defaultPrevented) is left alone. dragover repeats while files are over the page, so the
  // highlight ends shortly after it stops (dragleave alone is unreliable across browsers).
  $effect(() => {
    let off: ReturnType<typeof setTimeout> | undefined;
    const isFileDrag = (e: DragEvent) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
    const over = (e: DragEvent) => {
      if (!isFileDrag(e) || e.defaultPrevented) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      dragging = true;
      clearTimeout(off);
      off = setTimeout(() => { dragging = false; }, 150);
    };
    const drop = (e: DragEvent) => {
      if (!isFileDrag(e) || e.defaultPrevented) return;
      e.preventDefault();
      clearTimeout(off);
      dragging = false;
      add(Array.from(e.dataTransfer?.files ?? []));
    };
    document.addEventListener('dragenter', over);
    document.addEventListener('dragover', over);
    document.addEventListener('drop', drop);
    return () => {
      clearTimeout(off);
      document.removeEventListener('dragenter', over);
      document.removeEventListener('dragover', over);
      document.removeEventListener('drop', drop);
    };
  });

  // ---- Files out ----
  function saveBlob(blob: Blob, name: string) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  }

  function outputs(): OptimiseResult[] {
    return session.results.filter((r): r is OptimiseResult => !!r && r.status === 'ok' && !!r.outBytes);
  }

  function downloadOne(i: number) {
    const r = session.results[i];
    if (!r?.outBytes) return;
    saveBlob(new Blob([r.outBytes as BlobPart], { type: r.outType }), r.outName);
  }

  async function downloadAll() {
    const rows = outputs();
    if (!rows.length) return;
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    for (const r of rows) zip.file(r.outName, r.outBytes!);
    saveBlob(await zip.generateAsync({ type: 'blob' }), 'scalir-optimised.zip');
  }

  async function saveToFolder() {
    const w = window as PickerWindow;
    if (!w.showDirectoryPicker) return;
    let dir: DirHandle;
    try { dir = await w.showDirectoryPicker({ mode: 'readwrite' }); } catch { return; } // cancelled
    const rows = outputs();
    try {
      for (const r of rows) {
        const fh = await dir.getFileHandle(r.outName, { create: true });
        const out = await fh.createWritable();
        await out.write(r.outBytes as BlobPart);
        await out.close();
      }
      uiNotice = {
        text: rows.length === 1 ? 'Saved 1 file to the folder you chose.' : `Saved ${rows.length} files to the folder you chose.`,
        kind: 'info',
      };
    } catch {
      uiNotice = { text: 'Could not save to that folder. Try Download all (ZIP) instead.', kind: 'error' };
    }
  }

  // ---- Compare (the existing per-image compare, reused as it is) ----
  let compareIndex = $state<number | null>(null);
  let compareOpener: HTMLElement | null = null;

  function baseOpts(o: UiOpts): Partial<Options> {
    return {
      resizeMode: o.resizeMode, maxDim: o.maxDim, targetW: o.targetW, targetH: o.targetH,
      percent: o.percent, maxBytes: Math.round(o.maxMB * MB),
      prefix: o.prefix, rename: o.rename, suffix: o.suffix, lowercase: o.lowercase, slugify: o.slugify,
      allowWebp: o.allowWebp, qualityFloor: o.qualityFloor, outputFormat: o.outputFormat,
    };
  }

  async function openCompare(i: number, opener: HTMLElement) {
    compareOpener = opener;
    compareIndex = i;
    track('compare-opened');
    await tick();
    root?.querySelector<HTMLElement>('.cmp-dialog')?.focus();
  }

  async function closeCompare() {
    compareIndex = null;
    await tick();
    if (compareOpener?.isConnected) compareOpener.focus();
    compareOpener = null;
  }

  function applyImage(i: number, r: OptimiseResult, quality: number) {
    session.commitOne(i, r);
    track('optimise-single', { quality });
    void closeCompare();
  }

  function optimiseBatch() {
    void closeCompare();
    void session.run();
  }

  // ---- Settings ----
  function pickGoal(id: GoalId) { uiNotice = null; session.setGoal(id); }
  function pickFormat(f: OutputFormat) { uiNotice = null; session.setFormat(f); }
  function fineTune(patch: Partial<UiOpts>) { session.update(patch); }

  function openFullApp(e: MouseEvent) {
    track('open-full-app');
    // A modified click (new tab, new window) is left to the browser and the link's own URL.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onOpenFullApp();
  }
</script>

<div class="scalir-tool" id={anchor} bind:this={root}>
  <section class="sc-panel" aria-label="Scalir image optimiser">
    <div class="sc-band">
      <GoalPicker {opts} onPick={pickGoal} />
    </div>

    <div class="sc-band">
      <div role="status">
        {#if notice}
          <div class="sc-notice sc-notice--{notice.kind}">
            {#if notice.kind !== 'info'}<Icon name="alert" class="sc-notice-icon" />{/if}
            <p>{notice.text}</p>
          </div>
        {/if}
      </div>
      {#if hasFiles}
        <Results
          queue={session.queue}
          results={session.results}
          processing={session.processing}
          {dragging}
          canSaveFolder={canPickFolder}
          onAddMore={chooseFiles}
          onDownloadAll={downloadAll}
          onSaveFolder={saveToFolder}
          onCompare={openCompare}
          onDownload={downloadOne}
        />
      {:else}
        <DropZone
          {dragging}
          {canPickFolder}
          {loadingSamples}
          onChooseFiles={chooseFiles}
          onChooseFolder={chooseFolder}
          onSamples={trySamples}
        />
      {/if}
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
    </div>

    <div class="sc-band sc-band--sunken sc-footer">
      <div class="sc-footer-group">
        <FormatPicker value={opts.outputFormat} onPick={pickFormat} />
        <button
          type="button"
          class="sc-quiet sc-fine-toggle"
          aria-expanded={fineOpen}
          aria-controls={fineId}
          onclick={() => (fineOpen = !fineOpen)}
        >{fineOpen ? 'Hide fine-tune' : 'Fine-tune'}<Icon name="chevron" class="sc-chevron" /></button>
      </div>
      <div class="sc-footer-group">
        <span class="sc-private"><span class="sc-dot" aria-hidden="true"></span>0 bytes uploaded</span>
        {#if showFullApp}
          <a class="sc-quiet" href={fullHref} onclick={openFullApp}>Open full app<Icon name="out" /></a>
        {/if}
      </div>
    </div>

    <div class="sc-band sc-band--sunken sc-fine-band" id={fineId} hidden={!fineOpen}>
      <FineTune {opts} onChange={fineTune} />
    </div>
  </section>

  {#if compareIndex !== null && session.queue[compareIndex]}
    {@const i = compareIndex}
    <div class="sc-compare-host">
      <Compare
        item={session.queue[i]}
        result={session.results[i]}
        baseOpts={baseOpts(opts)}
        onApplyImage={(r, q) => applyImage(i, r, q)}
        onOptimiseBatch={optimiseBatch}
        onClose={() => void closeCompare()}
      />
    </div>
  {/if}
</div>

<style>
  .sc-panel {
    container: sc-tool / inline-size;
    background: var(--sc-panel-bg);
    border: var(--sc-size-hairline) solid var(--sc-panel-border);
    border-radius: var(--sc-panel-radius);
    box-shadow: var(--sc-shadow-raised);
    overflow: clip;
  }
  .sc-band { padding: var(--sc-space-lg); }
  .sc-band + .sc-band { border-block-start: var(--sc-size-hairline) solid var(--sc-panel-border); }
  .sc-band--sunken { background: var(--sc-panel-band); }
  .sc-file-input { display: none; }

  .sc-notice {
    display: flex; align-items: flex-start; gap: var(--sc-space-sm);
    padding: var(--sc-space-sm) var(--sc-space-md);
    border-radius: var(--sc-radius-md);
    margin-block-end: var(--sc-space-md);
  }
  .sc-notice--warn { background: var(--sc-notice-warn-bg); color: var(--sc-notice-warn-text); }
  .sc-notice--error { background: var(--sc-notice-error-bg); color: var(--sc-notice-error-text); }
  .sc-notice--info { background: var(--sc-surface-raised); color: var(--sc-text-primary); }
  .sc-notice :global(.sc-notice-icon) { margin-block-start: var(--sc-space-3xs); }
  .sc-notice--warn :global(.sc-notice-icon) { color: var(--sc-notice-warn-icon); }
  .sc-notice--error :global(.sc-notice-icon) { color: var(--sc-notice-error-icon); }

  .sc-footer {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
    gap: var(--sc-space-sm) var(--sc-space-lg);
    padding-block: var(--sc-space-md);
  }
  .sc-footer-group { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-sm) var(--sc-space-md); min-width: 0; }
  .sc-private {
    display: inline-flex; align-items: center; gap: var(--sc-space-xs);
    color: var(--sc-text-muted);
    font-size: var(--sc-font-size-small);
    letter-spacing: var(--sc-font-tracking-small);
    font-variant-numeric: tabular-nums;
  }
  .sc-dot {
    width: var(--sc-space-xs); height: var(--sc-space-xs);
    border-radius: var(--sc-radius-pill);
    background: var(--sc-state-done);
  }
  .sc-fine-toggle :global(.sc-chevron) {
    transition: rotate var(--sc-duration-fast) var(--sc-easing-standard);
  }
  .sc-fine-toggle[aria-expanded='true'] :global(.sc-chevron) { rotate: 180deg; }

  .sc-fine-band {
    transition: opacity var(--sc-duration-base) var(--sc-easing-out),
      translate var(--sc-duration-base) var(--sc-easing-out);
  }
  @starting-style {
    .sc-fine-band { opacity: 0; translate: 0 calc(-1 * var(--sc-space-2xs)); }
  }

  /* The reused compare dialog reads the old site's colour names; give them the tool's values. */
  .sc-compare-host {
    --bg: var(--sc-surface-ground);
    --panel: var(--sc-surface-panel);
    --line: var(--sc-border-subtle);
    --text: var(--sc-text-primary);
    --muted: var(--sc-text-muted);
    --accent: var(--sc-action-primary);
    --accent-ink: var(--sc-text-on-action);
    --ok: var(--sc-state-done);
    --warn: var(--sc-state-warn);
    --err: var(--sc-state-error);
  }

  @container sc-tool (max-width: 559px) {
    .sc-band { padding: var(--sc-space-md); }
    .sc-footer { padding-block: var(--sc-space-md); flex-direction: column; align-items: stretch; }
    .sc-footer-group:first-child { flex-direction: column; align-items: flex-start; }
  }
</style>
