<script lang="ts">
  // The centre pane of Organise pages: the drop zone until a file is added, then the pages as a
  // grid under their toolbar. Edits cost nothing until Download: the pane only changes a list of
  // page references. Files that cannot be used say why here and in the list, never quietly.
  import { tick, type Snippet } from 'svelte';
  import type { PagesSession } from '../pagesSession.svelte';
  import type { UiOpts } from '../../lib/persist';
  import type { GoalId } from '../../core/goals';
  import type { OutputFormat } from '../../core/types';
  import Icon from '../ui/Icon.svelte';
  import FileName from '../ui/FileName.svelte';
  import DropZone from '../ui/DropZone.svelte';
  import PagesToolbar from './PagesToolbar.svelte';
  import ResultDetails from './ResultDetails.svelte';
  import PageGrid from './PageGrid.svelte';
  import { pagesWord } from '../pagesModel';

  interface Props {
    pages: PagesSession;
    opts: UiOpts;
    onGoal: (g: GoalId) => void;
    onFormat: (f: OutputFormat) => void;
    dragging: boolean;
    onChooseFiles: () => void;
    notice: Snippet;
    markedFile: number | null;
    heading?: HTMLElement;
  }
  let { pages, opts, onGoal, onFormat, dragging, onChooseFiles, notice, markedFile, heading = $bindable() }: Props = $props();

  const uid = $props.id();
  let n = $derived(pages.items.length);
  let files = $derived(pages.files);
  let empty = $derived(files.length === 0 && !pages.reading);
  let title = $derived.by(() => {
    const ok = files.filter((f) => f.status === 'ok');
    if (!ok.length) return 'Pages';
    return ok.length === 1 ? `Pages: ${ok[0].name}` : `Pages: ${ok[0].name} and ${ok.length - 1} more`;
  });
  let problems = $derived(files.filter((f) => ['damaged', 'locked', 'toobig', 'toomany'].includes(f.status)));

  let toolbar: HTMLElement | undefined = $state();
  let toolbarH = $state(0);
  $effect(() => {
    if (!toolbar) { toolbarH = 0; return; }
    const ro = new ResizeObserver(() => (toolbarH = toolbar!.offsetHeight));
    ro.observe(toolbar);
    toolbarH = toolbar.offsetHeight;
    return () => ro.disconnect();
  });

  let grid: { goTo: (n: number) => void } | undefined = $state();
  let detailsOpen = $state(false);
  let detailsHeading: HTMLElement | undefined = $state();

  async function extract() {
    pages.setScope('selected');
    detailsOpen = true;
    await tick();
    detailsHeading?.focus();
  }

  // ---- The large preview ----
  let previewKey = $state<number | null>(null);
  let previewUrl = $state<{ url: string; w: number; h: number } | null>(null);
  let previewIdx = $derived(pages.items.findIndex((it) => it.key === previewKey));
  let previewItem = $derived(previewIdx >= 0 ? pages.items[previewIdx] : null);
  let previewBox: HTMLElement | undefined = $state();
  $effect(() => {
    const it = previewItem;
    previewUrl = null;
    if (!it) return;
    let live = true;
    pages.preview(it.file, it.page).then((p) => { if (live) previewUrl = p; else if (p) URL.revokeObjectURL(p.url); });
    return () => { live = false; };
  });
  $effect(() => { const u = previewUrl; return () => { if (u) URL.revokeObjectURL(u.url); }; });
  async function openPreview(key: number) {
    previewKey = key;
    await tick();
    previewBox?.focus();
  }
  function closePreview() {
    const key = previewKey;
    previewKey = null;
    if (key !== null) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus());
  }
  function stepPreview(by: number) {
    const to = pages.items[previewIdx + by];
    if (to) previewKey = to.key;
  }
  function onPreviewKey(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); closePreview(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stepPreview(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stepPreview(1); }
  }
  $effect(() => { if (previewKey !== null && previewIdx < 0) previewKey = null; });

  function onEscape() { if (pages.selected.size) pages.clearSelection(); }

  // ---- Password ----
  let password = $state('');
  let unlocking = $state(false);
  async function unlock(e: SubmitEvent) {
    e.preventDefault();
    const f = pages.locked;
    if (!f || !password) return;
    unlocking = true;
    await pages.unlock(f.id, password);
    unlocking = false;
    password = '';
  }
</script>

<section class="sc-pane sc-pane--compare sc-pane--pages" aria-labelledby="{uid}-h">
  <div class="sc-pane-head">
    <h2 id="{uid}-h" class="sc-pname-h" tabindex="-1" bind:this={heading}>{title}</h2>
    {#if n}<span class="sc-small sc-muted sc-fig sc-ppos">{pagesWord(n)}</span>{/if}
    {#if !empty}
      <span class="sc-pundo">
        {#if pages.canUndo && n}<button type="button" class="sc-quiet sc-pstart" onclick={() => pages.startAgain()}>Start again</button>{/if}
        <button type="button" class="sc-quiet sc-picon" aria-disabled={!pages.canUndo} aria-label={pages.canUndo ? `Undo ${pages.undoLabel}` : 'Nothing to undo'} onclick={() => pages.undo()}><Icon name="undo" /></button>
        <button type="button" class="sc-quiet sc-picon" aria-disabled={!pages.canRedo} aria-label={pages.canRedo ? `Redo ${pages.redoLabel}` : 'Nothing to redo'} onclick={() => pages.redo()}><Icon name="redo" /></button>
      </span>
    {/if}
  </div>

  <div class="sc-pane-body sc-pbody" class:sc-pbody--empty={empty}>
    {@render notice()}
    {#if empty}
      <DropZone {dragging} canPickFolder={false} loadingSamples={false} {onChooseFiles} onChooseFolder={() => {}} onSamples={() => {}} level={3} where="in this window" kind="pdfs" job="pages" />
    {:else}
      {#if pages.locked}
        {@const f = pages.locked}
        <form class="sc-pcard-note sc-pdf-unlock" onsubmit={unlock}>
          <p class="sc-pfail-h"><Icon name="lock" /> {f.name} has a password</p>
          <label for="{uid}-pw">Its password, to open it on this device</label>
          <div class="sc-pdf-unlock-row">
            <input id="{uid}-pw" type="password" autocomplete="off" bind:value={password} aria-describedby="{uid}-pw-note" aria-invalid={f.status === 'wrong-password'} />
            <button type="submit" class="sc-btn sc-btn--primary" disabled={!password || unlocking}>{unlocking ? 'Opening…' : 'Open'}</button>
            <button type="button" class="sc-quiet" onclick={() => pages.leaveOut(f.id)}>Leave it out</button>
          </div>
          {#if f.status === 'wrong-password'}<p class="sc-perr" role="alert">That password did not open this PDF.</p>{/if}
          <p class="sc-small sc-muted" id="{uid}-pw-note">The password stays in this window's memory. It is never saved or sent anywhere, and the new file has no password.</p>
        </form>
      {/if}
      {#if pages.signed}
        {@const f = pages.signed}
        <div class="sc-pcard-note" role="group" aria-label="{f.name} is signed">
          <p class="sc-pfail-h"><Icon name="alert" /> {f.message}</p>
          <div class="sc-pdf-unlock-row">
            <button type="button" class="sc-btn sc-btn--secondary" onclick={() => pages.useSigned(f.id)}>Use it anyway</button>
            <button type="button" class="sc-quiet" onclick={() => pages.leaveOut(f.id)}>Leave it out</button>
          </div>
        </div>
      {/if}
      {#each problems as f (f.id)}
        <div class="sc-pcard-note" role="group" aria-label="{f.name} was not added">
          <p class="sc-pfail-h"><Icon name="alert" /> <FileName name={f.name} /> was not added</p>
          <p class="sc-perr">{f.message}</p>
          <button type="button" class="sc-quiet" onclick={() => pages.leaveOut(f.id)}>Dismiss</button>
        </div>
      {/each}

      {#if pages.reading}<p class="sc-small sc-muted" role="status">Reading your PDFs, on your device.</p>{/if}

      {#if n}
        <PagesToolbar {pages} bind:el={toolbar} onGoTo={(p) => grid?.goTo(p)} onExtract={extract} />
        <ResultDetails {pages} {opts} {onGoal} {onFormat} bind:open={detailsOpen} bind:heading={detailsHeading} />

        {#if previewItem}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
          <div class="sc-ppreview" role="region" aria-label="Page {previewIdx + 1}, large" tabindex="-1" bind:this={previewBox} onkeydown={onPreviewKey}>
            <div class="sc-ppreview-bar">
              <strong>Page {previewIdx + 1}, large</strong>
              <button type="button" class="sc-quiet" disabled={previewIdx <= 0} onclick={() => stepPreview(-1)}><Icon name="arrow-left" />Previous</button>
              <button type="button" class="sc-quiet" disabled={previewIdx >= n - 1} onclick={() => stepPreview(1)}>Next<Icon name="arrow-right" /></button>
              <button type="button" class="sc-quiet" onclick={closePreview}>Close</button>
            </div>
            <div class="sc-ppreview-img">
              {#if previewUrl}
                <img src={previewUrl.url} alt="Page {previewIdx + 1}" style:transform="rotate({previewItem.rotate}deg)" style:max-height={previewItem.rotate % 180 ? 'min(70vw, 60dvh)' : '60dvh'} />
              {:else}<p class="sc-muted">Drawing the page…</p>{/if}
            </div>
          </div>
        {/if}

        <PageGrid bind:this={grid} {pages} onPreview={openPreview} {onEscape} {markedFile} toolbarHeight={toolbarH} />
      {:else if !pages.reading}
        <div class="sc-pzero">
          <p class="sc-pfail-h">No pages left.</p>
          <p class="sc-muted">
            {#if pages.canUndo}<button type="button" class="sc-quiet" onclick={() => pages.undo()}>Undo</button>, or add{:else}Add{/if} more files.
          </p>
        </div>
      {/if}
    {/if}
  </div>
</section>

<style>
  .sc-pname-h { display: block; flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sc-pname-h:focus { outline: none; }
  .sc-pname-h:focus-visible { outline: var(--sc-focus-width) solid var(--sc-focus-ring); }
  .sc-ppos { flex: none; }
  .sc-pundo { display: inline-flex; flex: none; gap: var(--sc-space-2xs); }
  .sc-pstart { white-space: nowrap; }
  .sc-picon { min-width: var(--sc-size-control-md); justify-content: center; }
  .sc-picon[aria-disabled='true'] { color: var(--sc-text-disabled); cursor: default; }
  .sc-picon :global(.sc-icon) { width: 1.25em; height: 1.25em; }

  .sc-pbody { display: flex; flex-direction: column; gap: var(--sc-space-md); padding: 0 var(--sc-space-lg) var(--sc-space-xl); }
  .sc-pbody > :global(.sc-notice-slot) { padding-block-start: var(--sc-space-md); }
  .sc-pbody--empty { padding-block-start: var(--sc-space-md); }
  .sc-pbody > :global(:not(.sc-notice-slot):first-child) { margin-block-start: var(--sc-space-md); }

  .sc-pcard-note { display: grid; gap: var(--sc-space-xs); flex: none; padding: var(--sc-space-md); border-radius: var(--sc-radius-md); background: var(--sc-surface-sunken); justify-items: start; }
  .sc-pcard-note p { margin: 0; text-wrap: pretty; }
  .sc-pfail-h { display: flex; align-items: center; gap: var(--sc-space-xs); font-weight: var(--sc-font-weight-semibold); overflow-wrap: anywhere; }
  .sc-pfail-h :global(.sc-icon) { flex: none; width: 1.25em; height: 1.25em; }
  .sc-perr { color: var(--sc-text-error); }
  .sc-pdf-unlock { max-width: 36rem; }
  .sc-pdf-unlock-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-xs); }
  .sc-pdf-unlock input {
    flex: 1 1 12rem; min-width: 0; min-height: var(--sc-size-control-md); padding-inline: var(--sc-space-sm);
    border: var(--sc-size-hairline) solid var(--sc-border-control); border-radius: var(--sc-radius-md);
    background: var(--sc-surface-panel); color: var(--sc-text-primary); font: inherit;
  }
  .sc-pzero { padding: var(--sc-space-xl); text-align: center; border-radius: var(--sc-compare-frame-radius); background: var(--sc-surface-sunken); }
  .sc-pzero p { margin: 0; }

  .sc-ppreview { display: grid; gap: var(--sc-space-xs); padding: var(--sc-space-sm); border-radius: var(--sc-radius-md); background: var(--sc-surface-sunken); outline: none; }
  .sc-ppreview:focus-visible { outline: var(--sc-focus-width) solid var(--sc-focus-ring); outline-offset: var(--sc-focus-offset); }
  .sc-ppreview-bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-xs) var(--sc-space-md); }
  .sc-ppreview-bar strong { margin-inline-end: auto; }
  .sc-ppreview-img { display: grid; place-items: center; min-height: 12rem; overflow: auto; }
  .sc-ppreview-img img { display: block; max-width: 100%; background: #fff; border-radius: var(--sc-radius-sm); box-shadow: 0 0 0 var(--sc-size-hairline) var(--sc-border-subtle); }

  @media (min-width: 720px) {
    .sc-pbody--empty { display: flex; flex-direction: column; min-height: calc(100dvh - var(--sc-space-3xl) * 3); }
    @media (max-width: 1119px) { .sc-pbody--empty { min-height: calc(100dvh - var(--sc-space-3xl) * 4); } }
    .sc-pbody--empty :global(.sc-drop) { flex: 1 1 auto; justify-content: center; }
  }
  @media (max-width: 719px) { .sc-pbody { padding-inline: var(--sc-space-md); } }
</style>
