<script lang="ts">
  // The embed: the tool section at the top of every scalir.org landing page. It is a front end on
  // a Session (src/tool/session.svelte.ts), which owns the queue, the settings and the runs; this
  // component only shows them and passes the visitor's choices back. It makes no assumption about
  // the page around it: styles are scoped under .scalir-tool, it renders no h1, and the only
  // page-wide thing it does is listen for files dropped anywhere while it is mounted.
  import { tick, untrack } from 'svelte';
  import { resultKey, type RowResult, type Session } from './session.svelte';
  import type { GoalId } from '../core/goals';
  import type { Options, OptimiseResult, OutputFormat } from '../core/types';
  import type { UiOpts } from '../lib/persist';
  import { loadSamples } from './samples';
  import { fullAppUrl, FULL_APP_URL } from './start';
  import type { FullAppOutcome } from './fullapp';
  import { ACCEPT, canPickFolder, pickFolderImages, downloadResult, downloadZip, saveToFolder as saveAllToFolder } from './files';
  import { useDocumentDrop } from './drop.svelte';
  import { createNotices } from './notice.svelte';
  import GoalPicker from './ui/GoalPicker.svelte';
  import FormatPicker from './ui/FormatPicker.svelte';
  import DropZone from './ui/DropZone.svelte';
  import Results from './ui/Results.svelte';
  import FineTune from './ui/FineTune.svelte';
  import Icon from './ui/Icon.svelte';
  import ConvertedTracker from './ui/ConvertedTracker.svelte';
  import { SIGNUP_URL } from './converted.svelte';
  import Compare from './ui/Compare.svelte';
  import { ensureToolStyles } from './ui/styles';

  interface Props {
    session: Session;
    showFullApp: boolean;
    // Opens the full app from the click; resolves how it went (fullapp.ts).
    onOpenFullApp: () => Promise<FullAppOutcome>;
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
  const MB = 1024 * 1024;

  let opts = $derived(session.opts);
  let hasFiles = $derived(session.queue.length > 0);
  let fineOpen = $state(false);
  let loadingSamples = $state(false);
  // One notice at a time, and the newest wins (see notice.svelte.ts).
  const notices = createNotices(untrack(() => session));
  let notice = $derived(notices.current);
  const say = notices.say;

  let fileInput: HTMLInputElement | undefined = $state();

  let fullHref = $derived(
    fullAppUrl(fullAppBase, { goal: opts.goal ?? undefined, format: opts.outputFormat }),
  );

  // ---- Files in ----
  function add(files: File[]) {
    if (!files.length) return;
    say(null);
    const run = session.addFiles(files);
    // addFiles sets its notice before its first await; take it now, so the same text after a
    // newer UI notice still shows (the effect only sees changes).
    notices.takeSession();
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
    if (!files) return; // cancelled
    if (!files.length) {
      say({
        text: 'No images in that folder. Choose one with JPG, PNG, WebP, AVIF, HEIC, GIF, TIFF or BMP files.',
        kind: 'warn',
      });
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

  // Drop anywhere on the page while the tool is mounted.
  const drop = useDocumentDrop(add);
  let dragging = $derived(drop.dragging);

  // ---- Files out ----
  // After a save (a download, the ZIP or a folder), one quiet line offers the next step. It never
  // shows before a save, and once dismissed it stays away for this mount.
  const GITHUB_URL = 'https://github.com/therealshxd/scalir';
  const STUDIO_URL = 'https://shad.digital';
  let saved = $state(false);
  let promptDismissed = $state(false);

  function downloadOne(i: number) {
    downloadResult(session.results[i]);
    saved = true;
  }

  async function downloadAll() {
    try {
      await downloadZip(session.results);
      saved = true;
    } catch {
      say({ text: 'Could not make the ZIP. Try again, or download the files one by one.', kind: 'error' });
    }
  }

  async function saveToFolder() {
    try {
      const n = await saveAllToFolder(session.results);
      if (n === null) return; // cancelled
      saved = true;
      say({
        text: n === 1 ? 'Saved 1 file to the folder you chose.' : `Saved ${n} files to the folder you chose.`,
        kind: 'info',
      });
    } catch {
      say({ text: 'Could not save to that folder. Try Download all (ZIP) instead.', kind: 'error' });
    }
  }

  // ---- Compare ----
  // Opened on a finished row. The page behind is inert while it is open, but a fine-tune re-run
  // already waiting can still replace the row's result: then the dialog closes, so a quality
  // chosen against the old result can never be written over the new one.
  let compare = $state<{ index: number; result: RowResult } | null>(null);
  let compareOpener: HTMLElement | null = null;

  function baseOpts(o: UiOpts): Partial<Options> {
    return {
      resizeMode: o.resizeMode, maxDim: o.maxDim, targetW: o.targetW, targetH: o.targetH,
      percent: o.percent, maxBytes: Math.round(o.maxMB * MB),
      prefix: o.prefix, rename: o.rename, suffix: o.suffix, lowercase: o.lowercase, slugify: o.slugify,
      allowWebp: o.allowWebp, qualityFloor: o.qualityFloor, outputFormat: o.outputFormat,
    };
  }

  function openCompare(i: number, opener: HTMLElement) {
    const r = session.results[i];
    if (!r || r.status !== 'ok' || !r.outBytes) return;
    compareOpener = opener;
    compare = { index: i, result: r };
    track('compare-opened');
  }

  async function closeCompare() {
    compare = null;
    await tick();
    if (compareOpener?.isConnected && document.activeElement !== compareOpener) compareOpener.focus();
    compareOpener = null;
  }

  $effect(() => {
    const c = compare;
    // Compared by the row's result key: a re-run writes a new one even when it hands back the same
    // bytes (a kept original), and a name change, which makes a new row object, keeps it.
    if (c && resultKey(session.results[c.index]) !== resultKey(c.result)) untrack(() => void closeCompare());
  });

  function applyImage(i: number, r: OptimiseResult, quality: number) {
    session.commitOne(i, r);
    track('optimise-single', { quality });
    void closeCompare();
  }

  // ---- Settings ----
  function pickGoal(id: GoalId) { say(null); session.setGoal(id); }
  function pickFormat(f: OutputFormat) { say(null); session.setFormat(f); }
  function fineTune(patch: Partial<UiOpts>) { session.update(patch); }

  // One open-full-app event per click, with how it went. With files the answer can take up to
  // 10 s; if the new tab was blocked or never said ready, the files stay here and the visitor
  // gets the plain link. While one handover is waiting, further clicks do nothing: no second tab,
  // and no late "Your files stay here" after the first one worked.
  let handingOver = $state(false);
  // Said in the status while a handover with files waits (up to 10 s), so a screen reader hears
  // that something is happening.
  const OPENING = 'Opening the full app…';

  async function openFullApp(e: MouseEvent) {
    // A modified click (new tab, new window) is left to the browser and the link's own URL.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      track('open-full-app', { outcome: 'link' });
      return;
    }
    e.preventDefault();
    if (handingOver) return;
    handingOver = true;
    if (hasFiles) say({ text: OPENING, kind: 'info' });
    let outcome: FullAppOutcome;
    try {
      outcome = await onOpenFullApp();
    } finally {
      handingOver = false;
      if (notices.current?.text === OPENING) say(null);
    }
    track('open-full-app', { outcome });
    if (outcome === 'blocked' || outcome === 'timeout') {
      say({
        text: 'Your files stay here. Add them again in the full app.',
        kind: 'warn',
        link: { href: fullHref, text: 'Launch full app without files' },
      });
    }
  }
</script>

<div class="scalir-tool" id={anchor}>
  <section class="sc-panel" aria-label="Scalir image optimiser">
    <div class="sc-band">
      <GoalPicker {opts} onPick={pickGoal} />
    </div>

    <div class="sc-band">
      <div role="status">
        {#if notice}
          <div class="sc-notice sc-notice--{notice.kind}">
            {#if notice.kind !== 'info'}<Icon name="alert" class="sc-notice-icon" />{/if}
            <p>
              {notice.text}
              {#if notice.link}
                <a
                  class="sc-notice-link"
                  href={notice.link.href}
                  target="_blank"
                  rel="noopener"
                  onclick={() => track('open-full-app', { outcome: 'link' })}
                >{notice.link.text}<Icon name="out" /></a>
              {/if}
            </p>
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
      <div aria-live="polite">
        {#if saved && hasFiles && !promptDismissed}
          <div class="sc-after-save">
            <p>
              Saved.
              {#if showFullApp}
                <a href={fullHref} target="_blank" rel="noopener" onclick={() => track('after-save-full-app')}>Open the full app<Icon name="out" /></a>,
              {/if}
              <a href={GITHUB_URL} target="_blank" rel="noopener" onclick={() => track('after-save-github')}>Star Scalir on GitHub<Icon name="out" /></a>,
              or see <a href={STUDIO_URL} target="_blank" rel="noopener" onclick={() => track('after-save-shad-digital')}>Shad Digital<Icon name="out" /></a>, the studio that makes Scalir.
            </p>
            <button type="button" class="sc-after-save-close" aria-label="Dismiss this message" onclick={() => (promptDismissed = true)}><Icon name="close" /></button>
          </div>
        {/if}
      </div>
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
      <div class="sc-tracker-slot" class:sc-tracker-slot--signup={!!SIGNUP_URL}><ConvertedTracker /></div>
      <div class="sc-footer-group">
        {#if showFullApp}
          <a class="sc-btn sc-btn--secondary sc-launch" href={fullHref} aria-disabled={handingOver || undefined} onclick={openFullApp}>Launch full app<Icon name="out" /></a>
        {/if}
      </div>
    </div>

    <div class="sc-band sc-band--sunken sc-fine-band" id={fineId} hidden={!fineOpen}>
      <FineTune {opts} onChange={fineTune} />
    </div>
  </section>

  {#if compare && session.queue[compare.index]}
    {@const c = compare}
    <Compare
      item={session.queue[c.index]}
      result={c.result}
      baseOpts={baseOpts(opts)}
      onApply={(r, q) => applyImage(c.index, r, q)}
      onClose={() => void closeCompare()}
    />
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

  .sc-after-save {
    display: flex; align-items: flex-start; justify-content: space-between; gap: var(--sc-space-sm);
    margin-block-start: var(--sc-space-md);
    color: var(--sc-text-muted);
    font-size: var(--sc-font-size-small);
    line-height: var(--sc-font-leading-compact);
    letter-spacing: var(--sc-font-tracking-small);
  }
  .sc-after-save p { margin: 0; text-wrap: pretty; }
  .sc-after-save a {
    display: inline-flex; align-items: center; gap: var(--sc-space-3xs);
    min-height: var(--sc-size-target-min);
    font-weight: var(--sc-font-weight-semibold);
  }
  .sc-after-save-close {
    flex: none; display: inline-flex; align-items: center; justify-content: center;
    min-width: var(--sc-size-target-min); min-height: var(--sc-size-target-min);
    padding: 0; border: 0; border-radius: var(--sc-radius-md);
    background: none; color: var(--sc-text-muted); cursor: pointer;
  }
  .sc-after-save-close:hover { color: var(--sc-text-primary); }

  .sc-notice {
    display: flex; align-items: flex-start; gap: var(--sc-space-sm);
    padding: var(--sc-space-sm) var(--sc-space-md);
    border-radius: var(--sc-radius-md);
    margin-block-end: var(--sc-space-md);
  }
  .sc-notice--warn { background: var(--sc-notice-warn-bg); color: var(--sc-notice-warn-text); }
  .sc-notice--error { background: var(--sc-notice-error-bg); color: var(--sc-notice-error-text); }
  .sc-notice--info { background: var(--sc-surface-raised); color: var(--sc-text-primary); }
  .sc-notice-link {
    display: inline-flex; align-items: center; gap: var(--sc-space-2xs);
    min-height: var(--sc-size-control-md);
    color: inherit; font-weight: var(--sc-font-weight-semibold);
    text-decoration: underline; text-underline-offset: 0.2em;
  }
  @media (pointer: fine) {
    .sc-notice-link { min-height: var(--sc-size-control-sm); }
  }
  .sc-notice :global(.sc-notice-icon) { margin-block-start: var(--sc-space-3xs); }
  .sc-notice--warn :global(.sc-notice-icon) { color: var(--sc-notice-warn-icon); }
  .sc-notice--error :global(.sc-notice-icon) { color: var(--sc-notice-error-icon); }

  .sc-footer {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
    gap: var(--sc-space-sm) var(--sc-space-lg);
    padding-block: var(--sc-space-md);
  }
  .sc-footer-group { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-sm) var(--sc-space-md); min-width: 0; }
  /* The converted tally. On a wide panel it sits beside Launch full app and wraps its words into the
     button's own height. Anywhere narrower, and wherever the build has the sign-up sentence, it takes a
     row of its own under the controls. Its room is kept whether or not there is a tally yet, so the
     panel never jumps when the first batch finishes. */
  .sc-tracker-slot { flex: 1 0 100%; order: 3; min-width: 0; --line: calc(var(--sc-font-size-small) * var(--sc-font-leading-compact)); min-block-size: var(--line); }
  .sc-tracker-slot--signup { min-block-size: calc(var(--line) * 2 + var(--sc-space-2xs)); }
  @container sc-tool (min-width: 1000px) {
    .sc-footer:not(:has(.sc-tracker-slot--signup)) { flex-wrap: nowrap; }
    .sc-footer:not(:has(.sc-tracker-slot--signup)) .sc-footer-group { flex: none; }
    .sc-tracker-slot:not(.sc-tracker-slot--signup) { flex: 1 1 0; order: 0; min-block-size: 0; text-align: end; }
  }
  /* Launch full app while its handover waits for the new tab: further clicks do nothing. */
  .sc-footer a[aria-disabled='true'] { cursor: progress; }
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

  @container sc-tool (max-width: 559px) {
    .sc-band { padding: var(--sc-space-md); }
    .sc-footer { padding-block: var(--sc-space-md); flex-direction: column; align-items: stretch; }
    .sc-footer-group:first-child { flex-direction: column; align-items: flex-start; }
    .sc-launch { width: 100%; }
    .sc-tracker-slot { flex: none; min-block-size: calc(var(--line) * 2); }
    .sc-tracker-slot--signup { min-block-size: calc(var(--line) * 4 + var(--sc-space-2xs)); }
  }
</style>
