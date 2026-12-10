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
  }
  let { queue, results, processing, selected, onSelect, onAddFiles, onStop, onClear }: Props = $props();

  const uid = $props.id();
  let list: HTMLUListElement | undefined = $state();

  // ---- Clear, after a confirmation ----
  let dialog: HTMLDialogElement;
  let addButton: HTMLButtonElement;
  let clearButton: HTMLButtonElement;
  let cancelButton: HTMLButtonElement;
  let confirmed = false;
  let clearText = $derived(
    queue.length === 1
      ? "This removes 1 image and its result. Your original file isn't affected."
      : `This removes all ${queue.length} images and their results. Your original files aren't affected.`,
  );

  function askClear() {
    if (!queue.length || dialog.open) return;
    confirmed = false;
    dialog.showModal();
    cancelButton.focus();
  }
  function confirmClear() {
    confirmed = true;
    dialog.close();
  }
  // Cancel, Escape and the backdrop leave the queue as it is and put focus back on Clear. After a
  // clear, Clear is disabled, so focus goes to Add files, the next thing to do.
  async function onClosed() {
    if (!confirmed) { clearButton.focus(); return; }
    confirmed = false;
    onClear();
    await tick();
    addButton.focus();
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

  function onKey(e: KeyboardEvent, i: number) {
    const to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? queue.length - 1 : -1;
    if (to < 0 || to >= queue.length || to === i) return;
    e.preventDefault();
    onSelect(to, { click: false, pointer: false });
    list?.querySelectorAll<HTMLButtonElement>('.sc-qitem')[to]?.focus();
  }
</script>

<section class="sc-pane sc-pane--queue" aria-labelledby="{uid}-h">
  <div class="sc-pane-head">
    <h2 id="{uid}-h" class="sc-qh">Queue <span class="sc-fig sc-muted sc-small">{queue.length}</span></h2>
    <div class="sc-qhead-actions">
      <button type="button" class="sc-quiet" bind:this={addButton} onclick={onAddFiles}><Icon name="plus" />Add files</button>
      <button
        type="button"
        class="sc-quiet"
        bind:this={clearButton}
        aria-haspopup="dialog"
        disabled={!queue.length}
        onclick={askClear}
      >Clear<span class="sc-vh">{' the queue'}</span></button>
    </div>
  </div>

  <div class="sc-pane-body">
    {#if queue.length}
      <ul class="sc-qlist" bind:this={list} aria-label="Your images">
        {#each queue as item, i (i)}
          {@const row = rowOf(i)}
          <li>
            <button
              type="button"
              class="sc-qitem"
              aria-current={i === selected ? 'true' : undefined}
              tabindex={i === selected ? 0 : -1}
              data-state={row.kind}
              onclick={(e) => onSelect(i, { click: true, pointer: e.detail > 0 })}
              onkeydown={(e) => onKey(e, i)}
            >
              <Thumb name={item.name} bytes={item.bytes} out={results[i]?.outBytes} outType={results[i]?.outType} />
              <span class="sc-qtext">
                <span class="sc-qname">{row.title}</span>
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
      <p class="sc-qempty">No images yet. Add some, or drop them anywhere in this window.</p>
    {/if}

    {#if queue.length}
      <p class="sc-qdrop sc-small">Drop more images anywhere</p>
      {#if processing}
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
