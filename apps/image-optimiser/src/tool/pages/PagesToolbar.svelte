<script lang="ts">
  // The toolbar above the grid. With nothing selected it holds Select, Size, Go to page and Save as.
  // With pages selected it becomes their actions: turn, delete, move, extract. Under 720 px those
  // actions are a fixed bar at the foot of the screen, with the less used ones in a tray above it
  // (inline, not a modal). The actions are a toolbar: one tab stop, Arrow keys between them. The
  // range, size and save-as controls are inputs, so they sit outside that.
  import type { PagesSession, SaveAs, Zoom } from '../pagesSession.svelte';
  import Icon, { type IconName } from '../ui/Icon.svelte';

  interface Props {
    pages: PagesSession;
    onGoTo: (position: number) => void;
    onExtract: () => void;
    el?: HTMLElement;
  }
  let { pages, onGoTo, onExtract, el = $bindable() }: Props = $props();

  const uid = $props.id();
  let n = $derived(pages.items.length);
  let count = $derived(pages.selected.size);

  // ---- Select by typing ----
  let range = $state('');
  let rangeError = $state('');
  let selectOpen = $state(false);
  function selectPages(e: SubmitEvent) {
    e.preventDefault();
    const r = pages.selectRange(range);
    rangeError = r.ok ? '' : r.error;
  }
  let goto = $state('');
  function go(e: SubmitEvent) {
    e.preventDefault();
    const v = Number(goto);
    if (Number.isInteger(v) && v >= 1) onGoTo(Math.min(v, n));
  }

  const SIZES: { id: Zoom; label: string; name: string }[] = [
    { id: 's', label: 'S', name: 'Small' }, { id: 'm', label: 'M', name: 'Medium' }, { id: 'l', label: 'L', name: 'Large' },
  ];
  const SAVE: { id: SaveAs; label: string }[] = [
    { id: 'one', label: 'One PDF' }, { id: 'several', label: 'Several PDFs' }, { id: 'images', label: 'Images' },
  ];

  // ---- The selection's actions: a toolbar ----
  let bar: HTMLElement | undefined = $state();
  function onBarKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
    const all = [...bar!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')].filter((b) => b.dataset.tool !== undefined);
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    e.preventDefault();
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (at + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length;
    all.forEach((b, i) => (b.tabIndex = i === to ? 0 : -1));
    all[to].focus();
  }

  // ---- More ----
  let more = $state(false);
  let position = $state('');
  function moveTo(e: SubmitEvent) {
    e.preventDefault();
    const v = Number(position);
    if (Number.isInteger(v) && v >= 1) { pages.moveTo(Math.min(v, n)); more = false; }
  }
  let firstSelectedKey = $derived(pages.items.find((it) => pages.selected.has(it.key))?.key);
  let canCut = $derived(count > 0 && pages.items.findIndex((it) => it.key === firstSelectedKey) > 0);
  $effect(() => { if (!count) more = false; });
</script>

<div class="sc-ptools" bind:this={el} class:sc-ptools--sel={count > 0}>
  {#if count === 0}
    <div class="sc-prow sc-prow--a">
      <button type="button" class="sc-quiet sc-pselbtn" aria-expanded={selectOpen} onclick={() => (selectOpen = !selectOpen)}>Select pages<Icon name="chevron" /></button>
      <div class="sc-pselect" class:sc-pselect--open={selectOpen}>
        <span class="sc-plabel" id="{uid}-sel">Select</span>
        <button type="button" class="sc-quiet" aria-describedby="{uid}-sel" disabled={!n} onclick={() => pages.selectAll()}>All<span class="sc-vh">{' pages'}</span></button>
        <button type="button" class="sc-quiet" aria-describedby="{uid}-sel" disabled={!n} onclick={() => pages.clearSelection()}>None</button>
        <form class="sc-pform" onsubmit={selectPages}>
          <label class="sc-plabel" for="{uid}-range">Pages</label>
          <input id="{uid}-range" class="sc-pinput" type="text" inputmode="text" autocomplete="off" placeholder="3-7, 10" bind:value={range} aria-invalid={!!rangeError} aria-describedby={rangeError ? `${uid}-rerr` : undefined} disabled={!n} />
          <button type="submit" class="sc-btn sc-btn--secondary sc-btn--sm" disabled={!n || !range.trim()}>Select</button>
        </form>
      </div>
      <div class="sc-pctl">
        <span class="sc-plabel" id="{uid}-size">Size</span>
        <div class="sc-seg sc-seg--sm" role="group" aria-labelledby="{uid}-size">
          {#each SIZES as s (s.id)}<button type="button" aria-pressed={pages.zoom === s.id} aria-label={s.name} onclick={() => pages.setZoom(s.id)}>{s.label}</button>{/each}
        </div>
      </div>
      <form class="sc-pform sc-pgoto" onsubmit={go}>
        <label class="sc-plabel" for="{uid}-goto">Go to page</label>
        <input id="{uid}-goto" class="sc-pinput sc-pinput--num" type="number" min="1" max={n || undefined} inputmode="numeric" bind:value={goto} disabled={!n} />
      </form>
    </div>
    {#if rangeError}<p class="sc-perr sc-small" id="{uid}-rerr">{rangeError}</p>{/if}
  {:else}
    <!-- svelte-ignore a11y_interactive_supports_focus -->
    <div class="sc-prow sc-prow--a sc-psel" role="toolbar" aria-label="Actions for the selected pages" bind:this={bar} onkeydown={onBarKey}>
      <span class="sc-psel-count sc-fig" aria-live="polite">{count} selected</span>
      <button type="button" class="sc-quiet sc-pact" data-tool tabindex="0" aria-label="Rotate left" onclick={() => pages.rotate(-90)}><Icon name="rotate-left" /><span class="sc-plab">Rotate left</span></button>
      <button type="button" class="sc-quiet sc-pact" data-tool tabindex="-1" aria-label="Rotate right" onclick={() => pages.rotate(90)}><Icon name="rotate-right" /><span class="sc-plab">Rotate right</span></button>
      <button type="button" class="sc-quiet sc-pact sc-pact--keep" data-tool tabindex="-1" onclick={() => pages.deleteSelected()}><Icon name="trash" />Delete</button>
      <button type="button" class="sc-quiet sc-pact sc-pact--wide" data-tool tabindex="-1" aria-label="Move earlier" onclick={() => pages.move(-1)}><Icon name="arrow-left" /><span class="sc-plab">Earlier</span></button>
      <button type="button" class="sc-quiet sc-pact sc-pact--wide" data-tool tabindex="-1" aria-label="Move later" onclick={() => pages.move(1)}><span class="sc-plab">Later</span><Icon name="arrow-right" /></button>
      <button type="button" class="sc-btn sc-btn--secondary sc-btn--sm sc-pextract" data-tool tabindex="-1" onclick={onExtract}>Extract these</button>
      <button type="button" class="sc-quiet sc-pact" data-tool tabindex="-1" aria-expanded={more} aria-controls="{uid}-more" onclick={() => (more = !more)}>More<Icon name="chevron" /></button>
      <button type="button" class="sc-quiet sc-pact" data-tool tabindex="-1" onclick={() => pages.clearSelection()}>Clear selection</button>
    </div>
    {#if more}
      <div class="sc-pmore" id="{uid}-more">
        <button type="button" class="sc-quiet" onclick={() => { pages.moveTo('start'); more = false; }}>Move to start</button>
        <button type="button" class="sc-quiet" onclick={() => pages.move(-1)}>Move earlier</button>
        <button type="button" class="sc-quiet" onclick={() => pages.move(1)}>Move later</button>
        <button type="button" class="sc-quiet" onclick={() => { pages.moveTo('end'); more = false; }}>Move to end</button>
        <form class="sc-pform" onsubmit={moveTo}>
          <label class="sc-plabel" for="{uid}-pos">Move to position</label>
          <input id="{uid}-pos" class="sc-pinput sc-pinput--num" type="number" min="1" max={n} inputmode="numeric" bind:value={position} />
          <button type="submit" class="sc-btn sc-btn--secondary sc-btn--sm" disabled={!position}>Move</button>
        </form>
        <button type="button" class="sc-quiet" disabled={!canCut} onclick={() => { if (firstSelectedKey !== undefined) pages.toggleCut(firstSelectedKey); more = false; }}><Icon name="scissors" />Split before here</button>
        <button type="button" class="sc-quiet" onclick={() => { onExtract(); more = false; }}>Save only these</button>
        <button type="button" class="sc-quiet" onclick={() => { pages.selectAll(); more = false; }}>Select all</button>
      </div>
    {/if}
  {/if}

  <div class="sc-prow sc-prow--b">
    <div class="sc-pctl">
      <span class="sc-plabel" id="{uid}-save">Save as</span>
      <div class="sc-seg-frame">
        <div class="sc-seg" role="group" aria-labelledby="{uid}-save">
          {#each SAVE as s (s.id)}<button type="button" aria-pressed={pages.saveAs === s.id} onclick={() => pages.setSaveAs(s.id)}>{s.label}</button>{/each}
        </div>
      </div>
    </div>
    <p class="sc-small sc-muted sc-psum">{pages.scope === 'selected' && count ? `Saving ${pages.scopedCount} of ${n}` : `Saving all ${n}`}</p>
  </div>
  {#if pages.building}
    <div class="sc-pbarwrap" role="progressbar" aria-label="Making your file" aria-valuemin="0" aria-valuemax={pages.progress?.of ?? 1} aria-valuenow={pages.progress?.done ?? 0}>
      <i style:transform="scaleX({pages.progress ? pages.progress.done / pages.progress.of : 0.15})"></i>
    </div>
  {/if}
</div>

<style>
  .sc-ptools {
    position: sticky; inset-block-start: 0; z-index: 3;
    display: grid; gap: var(--sc-space-2xs);
    padding: var(--sc-space-xs) var(--sc-space-lg) var(--sc-space-xs);
    background: var(--sc-surface-ground);
    border-block-end: var(--sc-size-hairline) solid var(--sc-pane-border);
    margin-inline: calc(-1 * var(--sc-space-lg));
  }
  .sc-prow { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-2xs) var(--sc-space-lg); min-width: 0; }
  .sc-pselect, .sc-pctl, .sc-pform { display: inline-flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-2xs) var(--sc-space-xs); }
  .sc-plabel { color: var(--sc-text-muted); font-size: var(--sc-font-size-small); font-weight: var(--sc-font-weight-semibold); white-space: nowrap; }
  .sc-pinput {
    min-height: var(--sc-size-control-md); width: 9rem; padding: 0 var(--sc-space-xs);
    background: var(--sc-input-bg); color: var(--sc-input-text);
    border: var(--sc-size-hairline) solid var(--sc-input-border); border-radius: var(--sc-input-radius); font: inherit;
  }
  .sc-pinput--num { width: 5rem; }
  .sc-pinput[aria-invalid='true'] { border-color: var(--sc-input-border-error); }
  @media (pointer: fine) { .sc-pinput { min-height: var(--sc-size-control-sm); } }
  .sc-perr { margin: 0; color: var(--sc-text-error); }
  .sc-pselbtn { display: none; }
  .sc-psum { margin-inline-start: auto; }
  .sc-seg-frame { min-width: 0; overflow-x: auto; padding: calc(var(--sc-focus-width) + var(--sc-focus-offset)); margin: calc(-1 * (var(--sc-focus-width) + var(--sc-focus-offset))); scrollbar-width: thin; }

  .sc-psel { gap: var(--sc-space-3xs) var(--sc-space-xs); }
  .sc-psel-count { font-weight: var(--sc-font-weight-bold); margin-inline-end: var(--sc-space-xs); }
  .sc-pact :global(.sc-icon) { width: 1.25em; height: 1.25em; }
  .sc-pmore {
    display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-2xs) var(--sc-space-md);
    padding: var(--sc-space-xs) var(--sc-space-sm); border-radius: var(--sc-radius-md); background: var(--sc-surface-sunken);
  }

  .sc-pbarwrap { height: var(--sc-progress-height); background: var(--sc-progress-track); border-radius: var(--sc-radius-pill); overflow: hidden; }
  .sc-pbarwrap i { display: block; height: 100%; background: var(--sc-progress-fill); transform-origin: left center; transition: transform var(--sc-duration-base) var(--sc-easing-out); }

  /* Two columns: the selection's actions are icons with names, except Delete, which keeps its word. */
  @container sc-tool (max-width: 659px) {
    .sc-plab { display: none; }
    .sc-pact { min-width: var(--sc-size-control-md); justify-content: center; }
    .sc-ptools { padding-inline: var(--sc-space-md); margin-inline: calc(-1 * var(--sc-space-md)); }
    .sc-prow { gap: var(--sc-space-2xs) var(--sc-space-md); }
  }

  /* Phone: the selection's actions are a fixed bar; the select tools wait behind "Select pages". */
  @media (max-width: 719px) {
    .sc-pselbtn { display: inline-flex; }
    .sc-pselect:not(.sc-pselect--open) { display: none; }
    .sc-psel {
      position: fixed; inset-inline: 0; inset-block-end: 0; z-index: 6; flex-wrap: nowrap; overflow-x: auto;
      padding: var(--sc-space-sm) var(--sc-space-md) calc(var(--sc-space-sm) + env(safe-area-inset-bottom, 0px));
      background: var(--sc-topbar-bg); border-block-start: var(--sc-size-hairline) solid var(--sc-topbar-border);
    }
    .sc-psel :global(.sc-pextract), .sc-pact--wide { display: none; }
    .sc-psel-count { white-space: nowrap; }
    .sc-psel > :global(*) { flex: none; }
    .sc-pmore { position: fixed; inset-inline: 0; inset-block-end: calc(var(--sc-size-control-lg) + var(--sc-space-lg)); z-index: 6; display: grid; grid-template-columns: 1fr 1fr; margin: 0 var(--sc-space-sm); box-shadow: var(--sc-shadow-overlay); }
    .sc-psum { display: none; }
  }
</style>
