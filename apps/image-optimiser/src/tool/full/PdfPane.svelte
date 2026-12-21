<script lang="ts">
  // The PDF tool's centre pane, beside the queue: the drop zone until a PDF is added, then the
  // selected file's first page before and after, side by side, with its sizes and Download. A
  // file that needs its password gets a password box here; one left alone says why. Pages are
  // drawn by the PDF worker and shown as pictures.
  import type { PdfSession, PdfRow } from '../pdfSession.svelte';
  import type { Snippet } from 'svelte';
  import Icon from '../ui/Icon.svelte';
  import FileName from '../ui/FileName.svelte';
  import DropZone from '../ui/DropZone.svelte';
  import { fmtBytes, rowState, savedPct } from '../ui/format';

  interface Props {
    pdf: PdfSession;
    index: number;
    dragging: boolean;
    canPickFolder: boolean;
    onChooseFiles: () => void;
    onChooseFolder: () => void;
    onDownload: (i: number) => void;
    notice: Snippet;
    heading?: HTMLElement;
  }
  let { pdf, index, dragging, canPickFolder, onChooseFiles, onChooseFolder, onDownload, notice, heading = $bindable() }: Props = $props();

  const uid = $props.id();

  let item = $derived(pdf.queue[index]);
  let result = $derived(pdf.results[index] as PdfRow | undefined);
  let kind = $derived(rowState(result, pdf.processing));
  let ready = $derived(!!result && result.status === 'ok' && !!result.outBytes);
  let title = $derived(item ? item.name : 'Add PDFs');
  let needsPassword = $derived(result?.refusal === 'password' || result?.refusal === 'wrong-password');

  // Page 1 before and after, drawn once per result.
  let before = $state<string | null>(null);
  let after = $state<string | null>(null);
  let drawing = $state(false);
  $effect(() => {
    const i = index, r = result;
    before = null; after = null;
    if (!pdf.queue[i] || !r || r.status !== 'ok') return;
    let live = true;
    drawing = true;
    Promise.all([pdf.preview(i, 'before'), r.kept ? Promise.resolve(null) : pdf.preview(i, 'after')])
      .then(([b, a]) => { if (live) { before = b; after = a; } })
      .finally(() => { if (live) drawing = false; });
    return () => { live = false; };
  });

  let password = $state('');
  let unlocking = $state(false);
  async function unlock(e: SubmitEvent) {
    e.preventDefault();
    if (!password) return;
    unlocking = true;
    await pdf.unlock(index, password);
    unlocking = false;
    password = '';
  }

  const pages = (n?: number) => (n === 1 ? '1 page' : `${n ?? 0} pages`);
</script>

<section class="sc-pane sc-pane--compare" aria-labelledby="{uid}-h">
  <div class="sc-pane-head">
    <h2 id="{uid}-h" class="sc-cmp-name" tabindex="-1" bind:this={heading}><FileName name={title} /></h2>
    {#if item}
      <span class="sc-small sc-muted sc-fig sc-cmp-pos">{index + 1} of {pdf.queue.length}</span>
      {#if ready}
        <button type="button" class="sc-quiet sc-cmp-dl" onclick={() => onDownload(index)}>
          <Icon name="down" />Download<span class="sc-vh">{" "}{result!.outName}</span>
        </button>
      {/if}
    {/if}
  </div>

  <div class="sc-pane-body sc-cmp-body" class:sc-cmp-body--empty={!item}>
    {@render notice()}
    {#if !item}
      <DropZone {dragging} {canPickFolder} loadingSamples={false} {onChooseFiles} {onChooseFolder} onSamples={() => {}} level={3} where="in this window" kind="pdfs" />
    {:else if ready}
      <div class="sc-pdf-facts">
        {#if result!.kept}
          <p><strong>{result!.message}</strong> {fmtBytes(result!.origBytes)}, {pages(result!.pages)}.</p>
        {:else}
          <p>
            <span class="sc-fig">{fmtBytes(result!.origBytes)}</span> to
            <span class="sc-fig sc-ok">{fmtBytes(result!.newBytes)}</span>,
            <strong class="sc-ok">{savedPct(result!.origBytes, result!.newBytes)}% smaller</strong>.
            {pages(result!.pages)}; text and links unchanged.
          </p>
        {/if}
      </div>
      <div class="sc-pdf-pages" class:sc-pdf-pages--one={result!.kept}>
        <figure>
          {#if before}<img src={before} alt="Page 1 of the original" />{:else}<div class="sc-pdf-blank">{drawing ? 'Drawing page 1…' : 'No preview'}</div>{/if}
          <figcaption class="sc-small sc-muted">{result!.kept ? 'Page 1' : 'Before, page 1'}</figcaption>
        </figure>
        {#if !result!.kept}
          <figure>
            {#if after}<img src={after} alt="Page 1 after compressing" />{:else}<div class="sc-pdf-blank">{drawing ? 'Drawing page 1…' : 'No preview'}</div>{/if}
            <figcaption class="sc-small sc-muted">After, page 1</figcaption>
          </figure>
        {/if}
      </div>
    {:else}
      <div class="sc-cmp-wait" data-state={kind}>
        {#if needsPassword}
          <Icon name="lock" class="sc-cmp-fail-icon" />
          <p class="sc-cmp-fail-h">{item.name} has a password</p>
          <form class="sc-pdf-unlock" onsubmit={unlock}>
            <label for="{uid}-pw">Its password, to open it on this device</label>
            <div class="sc-pdf-unlock-row">
              <input id="{uid}-pw" type="password" autocomplete="off" bind:value={password} aria-describedby="{uid}-pw-note" aria-invalid={result?.refusal === 'wrong-password'} />
              <button type="submit" class="sc-btn sc-btn--primary" disabled={!password || unlocking}>{unlocking ? 'Opening…' : 'Open'}</button>
            </div>
            {#if result?.refusal === 'wrong-password'}<p class="sc-cmp-fail" role="alert">{result.message}</p>{/if}
            <p class="sc-small sc-muted" id="{uid}-pw-note">The smaller copy keeps the same password. It is never saved or sent anywhere.</p>
          </form>
        {:else if kind === 'error'}
          <Icon name="alert" class="sc-cmp-fail-icon" />
          <p class="sc-cmp-fail-h">{item.name} was left as it is</p>
          <p class="sc-cmp-fail">{result?.message}</p>
        {:else}
          <p>{kind === 'working' ? 'Working on this PDF, on your device.' : 'Waiting to start.'}</p>
          <p class="sc-small sc-muted">Page 1 before and after shows here when it is done.</p>
        {/if}
      </div>
    {/if}
  </div>
</section>

<style>
  .sc-cmp-name { display: block; flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sc-cmp-name:focus { outline: none; }
  .sc-cmp-name:focus-visible { outline: var(--sc-focus-width) solid var(--sc-focus-ring); }
  .sc-cmp-pos { flex: none; }
  .sc-cmp-dl { flex: none; }

  .sc-cmp-body { display: grid; gap: var(--sc-space-md); align-content: start; padding: var(--sc-space-md) var(--sc-space-lg) var(--sc-space-lg); }

  .sc-pdf-facts p { margin: 0; text-wrap: pretty; }
  .sc-pdf-pages { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sc-space-md); }
  .sc-pdf-pages--one { grid-template-columns: minmax(0, 28rem); }
  .sc-pdf-pages figure { margin: 0; display: grid; gap: var(--sc-space-2xs); }
  .sc-pdf-pages img, .sc-pdf-blank {
    display: block; width: 100%; height: auto; max-height: calc(100dvh - var(--sc-space-3xl) * 4); object-fit: contain;
    border-radius: var(--sc-radius-sm); background: #fff;
    box-shadow: 0 0 0 var(--sc-size-hairline) var(--sc-border-subtle);
  }
  .sc-pdf-blank { display: grid; place-items: center; aspect-ratio: 210 / 297; background: var(--sc-surface-sunken); color: var(--sc-text-muted); }

  .sc-cmp-wait {
    display: grid; place-content: center; gap: var(--sc-space-2xs); text-align: center;
    min-height: calc(var(--sc-space-3xl) * 4);
    padding: var(--sc-space-lg);
    border-radius: var(--sc-compare-frame-radius);
    background: var(--sc-surface-sunken);
  }
  .sc-cmp-fail { color: var(--sc-text-error); text-wrap: pretty; max-width: 44ch; margin-inline: auto; }
  .sc-cmp-fail-h { font-weight: var(--sc-font-weight-semibold); overflow-wrap: anywhere; }
  .sc-cmp-wait :global(.sc-cmp-fail-icon) { width: var(--sc-space-xl); height: var(--sc-space-xl); margin-inline: auto; color: var(--sc-text-muted); }
  .sc-cmp-wait[data-state='error'] :global(.sc-cmp-fail-icon) { color: var(--sc-state-error); }

  .sc-pdf-unlock { display: grid; gap: var(--sc-space-xs); max-width: 26rem; margin-inline: auto; text-align: start; }
  .sc-pdf-unlock-row { display: flex; gap: var(--sc-space-xs); }
  .sc-pdf-unlock input {
    flex: 1 1 auto; min-width: 0; min-height: var(--sc-size-control-md); padding-inline: var(--sc-space-sm);
    border: var(--sc-size-hairline) solid var(--sc-border-strong, var(--sc-border-subtle)); border-radius: var(--sc-radius-md);
    background: var(--sc-surface-panel); color: var(--sc-text-primary); font: inherit;
  }

  @media (min-width: 720px) {
    .sc-cmp-body--empty { display: flex; flex-direction: column; min-height: calc(100dvh - var(--sc-space-3xl) * 3); }
    @media (max-width: 1119px) { .sc-cmp-body--empty { min-height: calc(100dvh - var(--sc-space-3xl) * 4); } }
    .sc-cmp-body--empty :global(.sc-drop) { flex: 1 1 auto; justify-content: center; }
  }
  @media (max-width: 719px) {
    .sc-cmp-body { padding: var(--sc-space-md); }
    .sc-pdf-pages { grid-template-columns: 1fr 1fr; gap: var(--sc-space-sm); }
  }
</style>
