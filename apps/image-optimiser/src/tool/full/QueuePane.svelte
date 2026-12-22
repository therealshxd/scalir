<script lang="ts" module>
  export interface FileRow {
    id: number; name: string; bytes: Uint8Array;
    /** The second line: "30 pages, 2.1 MB". */
    line: string;
    kind: 'working' | 'ok' | 'error' | 'waiting';
    /** What a file in trouble says ("Needs its password"). */
    word: string;
  }
</script>

<script lang="ts">
  // The queue: every file in queue order with its thumbnail, its sizes and the verdict (the
  // embed's badges: "77% smaller", "Already small, kept as is", "12% larger"). Each row is a
  // button; the pressed one is shown in the compare pane. Up and Down move between rows. A row
  // still working carries a bar along its foot. "Clear" in the header asks first, in a small
  // modal dialog (the full app's one modal): Cancel is the default, and Escape cancels.
  import { tick } from 'svelte';
  import type { RowResult } from '../session.svelte';
  import Icon from '../ui/Icon.svelte';
  import Thumb from '../ui/Thumb.svelte';
  import FileName from '../ui/FileName.svelte';
  import { fmtBytes, rowState, savedPct, verdict } from '../ui/format';

  interface Props {
    queue: readonly { name: string; bytes: Uint8Array; size: number }[];
    results: readonly (RowResult | undefined)[];
    processing: boolean;
    selected: number;
    // click: the visitor chose this row (pointer, Enter or Space), not an arrow-key move.
    onSelect: (i: number, how: { click: boolean; pointer: boolean }) => void;
    onAddFiles: () => void;
    onStop: () => void;
    onClear: () => void;
    noun?: { one: string; many: string };   // "image"/"images", or "PDF"/"PDFs"
    /** Organise pages: the files that make up the document, each with its page count. Rows are not
     *  selectable: they are the legend of the grid, and Remove takes a file's pages out. */
    rows?: FileRow[];
    heading?: string;
    onRemove?: (id: number) => void;
    onHover?: (id: number | null) => void;
  }
  let { queue, results, processing, selected, onSelect, onAddFiles, onStop, onClear, noun = { one: 'image', many: 'images' }, rows, heading = 'Queue', onRemove, onHover }: Props = $props();
  let count = $derived(rows ? rows.length : queue.length);

  const uid = $props.id();
  let list: HTMLUListElement | undefined = $state();

  // ---- Sorting and finding failures (for batches of dozens) ----
  // The list shows the queue in a display order; the selection and everything else stay keyed by the
  // file's place in the queue, so sorting never changes which file is which.
  type Sort = 'queue' | 'saving' | 'least' | 'size' | 'name';
  const SORTS: readonly { id: Sort; label: string }[] = [
    { id: 'queue', label: 'Order added' }, { id: 'saving', label: 'Biggest saving' },
    { id: 'least', label: 'Smallest saving' }, { id: 'size', label: 'Largest file' }, { id: 'name', label: 'Name' },
  ];
  let sort = $state<Sort>('queue');
  let onlyAttention = $state(false);
  const needsAttention = (i: number) => {
    const k = rowState(results[i], processing);
    return k === 'error' || k === 'larger';
  };
  let attention = $derived(queue.reduce((n, _, i) => n + (needsAttention(i) ? 1 : 0), 0));
  const saving = (i: number) => {
    const r = results[i];
    return r && r.status === 'ok' ? savedPct(r.origBytes, r.newBytes) : Number.NEGATIVE_INFINITY;
  };
  let order = $derived.by(() => {
    let idx = queue.map((_, i) => i);
    if (onlyAttention && attention > 0) idx = idx.filter(needsAttention);
    if (sort === 'saving') idx.sort((a, b) => saving(b) - saving(a) || a - b);
    else if (sort === 'least') idx.sort((a, b) => saving(a) - saving(b) || a - b);
    else if (sort === 'size') idx.sort((a, b) => queue[b].size - queue[a].size || a - b);
    else if (sort === 'name') idx.sort((a, b) => queue[a].name.localeCompare(queue[b].name) || a - b);
    return idx;
  });
  // The filter lets go by itself once nothing needs attention.
  $effect(() => { if (attention === 0) onlyAttention = false; });

  // ---- Clear, after a confirmation ----
  let dialog: HTMLDialogElement;
  let addButton: HTMLButtonElement;
  let clearButton: HTMLButtonElement;
  let cancelButton: HTMLButtonElement;
  let confirmed = false;
  let clearText = $derived(
    rows
      ? (count === 1 ? `This removes 1 ${noun.one} and its pages from the document. Your original file isn't affected.` : `This removes all ${count} ${noun.many} and their pages from the document. Your original files aren't affected.`)
      : count === 1
        ? `This removes 1 ${noun.one} and its result. Your original file isn't affected.`
        : `This removes all ${count} ${noun.many} and their results. Your original files aren't affected.`,
  );

  function askClear() {
    if (!count || dialog.open) return;
    confirmed = false;
    dialog.showModal();
    cancelButton.focus();
  }
  function confirmClear() {
    confirmed = true;
    dialog.close();
  }
  // Cancel, Escape and the backdrop leave the queue as it is and put focus back on Clear. After a
  // clear, the queue column is gone, so focus goes to Choose files, the next thing to do.
  async function onClosed() {
    if (!confirmed) { clearButton.focus(); return; }
    confirmed = false;
    onClear();
    await tick();
    // With the queue empty its column is not shown: the next thing to do is the drop zone's
    // Choose files.
    const next = document.querySelector<HTMLElement>('.sc-app .sc-drop .sc-btn--primary');
    (next ?? addButton).focus();
  }
  // A press on the backdrop (the dialog element itself, outside its box) cancels.
  function onDialogClick(e: MouseEvent) { if (e.target === dialog) dialog.close(); }

  function rowOf(i: number) {
    const r = results[i];
    const kind = rowState(r, processing);
    const ok = !!r && r.status === 'ok';
    return {
      kind,
      title: ok && r.outName ? r.outName : queue[i].name,
      sizes: ok ? `${fmtBytes(r.origBytes)} to ${fmtBytes(r.newBytes)}` : fmtBytes(queue[i].size),
      word: verdict(r, processing),
      pct: ok ? savedPct(r.origBytes, r.newBytes) : 0,
      bar: kind === 'working' ? 'working' : kind === 'waiting' || kind === 'error' ? 'off' : 'done',
    };
  }

  // Arrow keys move through the list as it is shown (sorted or filtered); `pos` is the place in it.
  function onKey(e: KeyboardEvent, pos: number) {
    const to = e.key === 'ArrowDown' ? pos + 1 : e.key === 'ArrowUp' ? pos - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? order.length - 1 : -1;
    if (to < 0 || to >= order.length || to === pos) return;
    e.preventDefault();
    onSelect(order[to], { click: false, pointer: false });
    list?.querySelectorAll<HTMLButtonElement>('.sc-qitem')[to]?.focus();
  }
</script>

<section class="sc-pane sc-pane--queue" aria-labelledby="{uid}-h">
  <div class="sc-pane-head">
    <h2 id="{uid}-h" class="sc-qh">{heading} <span class="sc-fig sc-muted sc-small">{count}</span></h2>
    <div class="sc-qhead-actions">
      <button type="button" class="sc-quiet" bind:this={addButton} onclick={onAddFiles}><Icon name="plus" />Add files</button>
      <button
        type="button"
        class="sc-quiet"
        bind:this={clearButton}
        aria-haspopup="dialog"
        disabled={!count}
        onclick={askClear}
      >Clear<span class="sc-vh">{' the queue'}</span></button>
    </div>
  </div>

  <div class="sc-pane-body">
    {#if rows}
      <ul class="sc-qlist" aria-label="Your {noun.many}">
        {#each rows as row (row.id)}
          <li onmouseenter={() => onHover?.(row.id)} onmouseleave={() => onHover?.(null)} onfocusin={() => onHover?.(row.id)} onfocusout={() => onHover?.(null)}>
            <div class="sc-qitem sc-qitem--file" data-state={row.kind}>
              <Thumb name={row.name} bytes={row.bytes} />
              <span class="sc-qtext">
                <span class="sc-qname"><FileName name={row.name} /></span>
                <span class="sc-qmeta sc-small">
                  <span class="sc-fig sc-qsizes">{row.line}</span>
                  {#if row.kind === 'working' || row.kind === 'waiting'}<span class="sc-qsave"><span class="sc-badge sc-badge--pending">Reading</span></span>
                  {:else if row.kind === 'error'}<span class="sc-qerror sc-qword">{row.word}</span>{/if}
                </span>
              </span>
              {#if onRemove}<button type="button" class="sc-quiet sc-qremove" onclick={() => onRemove(row.id)} aria-label="Remove {row.name}"><Icon name="close" /></button>{/if}
            </div>
          </li>
        {/each}
      </ul>
    {:else if queue.length}
      {#if queue.length >= 8 || attention > 0}
        <div class="sc-qtools">
          {#if queue.length >= 8}<label class="sc-qsort">
            <span class="sc-small sc-muted">Sort</span>
            <select bind:value={sort}>
              {#each SORTS as s (s.id)}<option value={s.id}>{s.label}</option>{/each}
            </select>
          </label>{/if}
          {#if attention > 0}
            <button type="button" class="sc-quiet sc-qattn" aria-pressed={onlyAttention} onclick={() => (onlyAttention = !onlyAttention)}>
              {onlyAttention ? 'Show all' : 'Needs attention'}<span class="sc-fig sc-qwarn">{attention}</span>
            </button>
          {/if}
        </div>
      {/if}
      <ul class="sc-qlist" bind:this={list} aria-label="Your {noun.many}">
        {#each order as i, pos (i)}
          {@const item = queue[i]}
          {@const row = rowOf(i)}
          <li>
            <button
              type="button"
              class="sc-qitem"
              aria-current={i === selected ? 'true' : undefined}
              tabindex={(order.includes(selected) ? i === selected : pos === 0) ? 0 : -1}
              data-state={row.kind}
              onclick={(e) => onSelect(i, { click: true, pointer: e.detail > 0 })}
              onkeydown={(e) => onKey(e, pos)}
            >
              <Thumb name={item.name} bytes={item.bytes} out={results[i]?.outBytes} outType={results[i]?.outType} />
              <span class="sc-qtext">
                <span class="sc-qname"><FileName name={row.title} /></span>
                <!-- Two cells: the figures, then the saving in a right-aligned column ("45%", read
                     as "45% smaller"). Word states take the whole line under the figures. -->
                <span class="sc-qmeta sc-small">
                  <span class="sc-fig sc-qsizes">{row.sizes}</span>
                  {#if row.kind === 'waiting' || row.kind === 'working'}
                    <span class="sc-qsave"><span class="sc-badge sc-badge--pending">{row.word}</span></span>
                  {:else if row.kind === 'ok'}
                    <span class="sc-fig sc-ok sc-qsave">{row.pct}%<span class="sc-vh">{' smaller'}</span></span>
                  {:else if row.kind === 'larger'}
                    <span class="sc-fig sc-qwarn sc-qword">{row.word}</span>
                  {:else if row.kind === 'error'}
                    <span class="sc-qerror sc-qword">{row.word}</span>
                  {:else}
                    <span class="sc-muted sc-qword">{row.word}</span>
                  {/if}
                </span>
              </span>
              <span class="sc-qbar" data-bar={row.bar} aria-hidden="true"><i></i></span>
            </button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="sc-qempty">No {noun.many} yet. Add some, or drop them anywhere in this window.</p>
    {/if}

    {#if count}
      <p class="sc-qdrop sc-small">Drop more {noun.many} anywhere</p>
      {#if processing && !rows}
        <div class="sc-qactions">
          <button type="button" class="sc-quiet" onclick={onStop}>Stop</button>
        </div>
      {/if}
    {/if}
  </div>
</section>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
  class="sc-confirm"
  bind:this={dialog}
  aria-labelledby="{uid}-clear-h"
  aria-describedby="{uid}-clear-p"
  onclose={onClosed}
  onclick={onDialogClick}
>
  <div class="sc-confirm-box">
    <h2 class="sc-confirm-title" id="{uid}-clear-h">Clear the queue?</h2>
    <p id="{uid}-clear-p">{clearText}</p>
    <div class="sc-confirm-actions">
      <button type="button" class="sc-btn sc-btn--secondary" bind:this={cancelButton} onclick={() => dialog.close()}>Cancel</button>
      <button type="button" class="sc-btn sc-confirm-clear" onclick={confirmClear}>Clear the queue</button>
    </div>
  </div>
</dialog>

<style>
  .sc-qh { display: flex; align-items: baseline; gap: var(--sc-space-xs); }
  .sc-qhead-actions { display: flex; align-items: center; gap: var(--sc-space-xs); }
  .sc-qhead-actions .sc-quiet:disabled { color: var(--sc-text-disabled); }
  .sc-qtools { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--sc-space-2xs) var(--sc-space-sm); padding: 0 var(--sc-space-xs) var(--sc-space-xs); }
  .sc-qsort { display: inline-flex; align-items: center; gap: var(--sc-space-xs); }
  .sc-qsort select {
    min-height: var(--sc-size-control-md); padding: 0 var(--sc-space-xs);
    background: var(--sc-input-bg); color: var(--sc-input-text);
    border: var(--sc-size-hairline) solid var(--sc-input-border); border-radius: var(--sc-input-radius);
  }
  @media (pointer: fine) { .sc-qsort select, .sc-qattn { min-height: var(--sc-size-control-sm); } }
  .sc-qattn .sc-fig { margin-inline-start: var(--sc-space-2xs); }
  .sc-qremove { min-width: var(--sc-size-control-md); justify-content: center; }
  .sc-qremove :global(.sc-icon) { width: 1em; height: 1em; }
  .sc-qlist > li { content-visibility: auto; contain-intrinsic-size: auto var(--sc-space-3xl); }
  .sc-qlist { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sc-space-2xs); }
  .sc-qitem {
    position: relative; overflow: hidden;
    display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center;
    gap: var(--sc-space-sm);
    width: 100%; padding: var(--sc-space-xs);
    border: var(--sc-size-hairline) solid transparent; border-radius: var(--sc-radius-md);
    background: var(--sc-surface-clear); color: var(--sc-text-primary);
    text-align: start;
    transition: background-color var(--sc-duration-instant) var(--sc-easing-standard),
      border-color var(--sc-duration-instant) var(--sc-easing-standard);
  }
  .sc-qitem:hover { background: var(--sc-queue-item-bg-hover); }
  .sc-qitem[aria-current='true'] {
    background: var(--sc-queue-item-bg-selected);
    border-color: var(--sc-queue-item-border-selected);
  }
  .sc-qitem--file { grid-template-columns: auto minmax(0, 1fr) auto; }
  .sc-qtext { display: grid; min-width: 0; }
  .sc-qname {
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    font-weight: var(--sc-font-weight-semibold);
  }
  .sc-qmeta {
    display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: baseline;
    gap: 0 var(--sc-space-xs);
  }
  .sc-qsave { justify-self: end; text-align: end; }
  .sc-qword { grid-column: 1 / -1; }
  .sc-qsizes { color: var(--sc-text-muted); overflow: hidden; text-overflow: ellipsis; }
  .sc-qwarn { color: var(--sc-text-warn); }
  .sc-qerror { color: var(--sc-text-error); }

  /* The working bar: fills by scaleX on a long slowing curve (the engine gives no per-file
     percentage), completes green when the file lands, then fades. */
  .sc-qbar {
    position: absolute; inset-inline: var(--sc-space-xs); inset-block-end: var(--sc-space-3xs);
    height: var(--sc-progress-height);
    background: var(--sc-progress-track);
    border-radius: var(--sc-radius-pill);
    overflow: hidden; pointer-events: none;
  }
  .sc-qbar i {
    display: block; width: 100%; height: 100%;
    background: var(--sc-progress-fill);
    transform-origin: left center; transform: scaleX(0);
  }
  .sc-qbar[data-bar='off'] { display: none; }
  .sc-qbar[data-bar='working'] i {
    transform: scaleX(0.9);
    transition: transform calc(var(--sc-duration-count) * 8) var(--sc-easing-out);
  }
  @starting-style {
    .sc-qbar[data-bar='working'] i { transform: scaleX(0); }
  }
  .sc-qbar[data-bar='done'] {
    opacity: 0;
    transition: opacity var(--sc-duration-slow) var(--sc-easing-standard) calc(var(--sc-duration-slow) * 2);
  }
  .sc-qbar[data-bar='done'] i {
    transform: scaleX(1);
    background: var(--sc-progress-fill-done);
    transition: transform var(--sc-duration-slow) var(--sc-easing-out),
      background-color var(--sc-duration-slow) var(--sc-easing-standard);
  }

  .sc-qempty { color: var(--sc-text-muted); padding: var(--sc-space-xs) var(--sc-space-2xs); text-wrap: pretty; }
  @media (pointer: coarse) { .sc-qdrop { display: none; } }
  .sc-qdrop {
    margin-block-start: var(--sc-space-sm);
    padding: var(--sc-space-md);
    border: var(--sc-size-hairline) dashed var(--sc-border-control);
    border-radius: var(--sc-radius-md);
    text-align: center; color: var(--sc-text-muted);
  }
  .sc-qactions {
    display: flex; flex-wrap: wrap; justify-content: flex-start;
    gap: 0 var(--sc-space-lg);
    margin-block-start: var(--sc-space-xs);
  }

  /* Clear the queue? A small modal: panel ground, the compare dialog's radius, shadow and
     backdrop. Cancel (secondary) comes first and has focus; Clear the queue is the one red button. */
  .sc-confirm {
    width: min(calc(100% - 2 * var(--sc-space-md)), calc(var(--sc-space-3xl) * 7));
    max-width: none;
    padding: 0;
    border: var(--sc-size-hairline) solid var(--sc-panel-border);
    border-radius: var(--sc-panel-radius);
    background: var(--sc-panel-bg);
    color: var(--sc-text-primary);
    box-shadow: var(--sc-shadow-overlay);
  }
  .sc-confirm[open] {
    transition: opacity var(--sc-duration-base) var(--sc-easing-out),
      translate var(--sc-duration-base) var(--sc-easing-out);
  }
  @starting-style {
    .sc-confirm[open] { opacity: 0; translate: 0 calc(var(--sc-space-3xs) * 3); }
  }
  .sc-confirm::backdrop {
    background: color-mix(in srgb, var(--sc-surface-ground) 85%, transparent);
  }
  .sc-confirm-box { display: grid; gap: var(--sc-space-sm); padding: var(--sc-space-lg); }
  .sc-confirm-title {
    font-size: var(--sc-font-size-title); font-weight: var(--sc-font-weight-bold);
    line-height: var(--sc-font-leading-snug);
  }
  .sc-confirm p { color: var(--sc-text-muted); text-wrap: pretty; }
  .sc-confirm-actions {
    display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--sc-space-sm);
    margin-block-start: var(--sc-space-sm);
  }
  .sc-confirm-clear { background: var(--sc-state-error); color: var(--sc-text-on-warn); }
  .sc-confirm-clear:hover { background: var(--sc-text-error); }

  @media (max-width: 559px) {
    .sc-confirm-box { padding: var(--sc-space-md); }
    .sc-confirm-actions > .sc-btn { flex: 1 1 auto; }
  }
</style>
