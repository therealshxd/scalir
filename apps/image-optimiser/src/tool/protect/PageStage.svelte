<script lang="ts">
  // One big page with the mark layer on it. Press and drag to mark an area (at least 24 px each
  // way); "Add an area" puts one in the middle for keyboard use. Each mark on the page is a
  // button in one group: arrow keys move it by 1% of the page (Shift: 5%), Alt and arrows resize
  // it, Delete removes it. The marks panel lists every mark with the same names and is the
  // accessible way in; this layer is a convenience on top of it. Found words that are not marks yet
  // are dashed, marks are solid with a wash that keeps the text readable, and "Show as it will
  // look" turns marks black.
  import { tick } from 'svelte';
  import type { ProtectSession, RedactState } from '../protectSession.svelte';
  import type { Rect } from '../../pdf/redact';
  import { mm, plural, rectToView, unturned, viewToRect, type Turn, type UiMark, type ViewBox } from './model';
  import Icon from '../ui/Icon.svelte';

  interface Props { session: ProtectSession; redact: RedactState }
  let { session, redact }: Props = $props();

  let size = $derived(redact.sizes[redact.page]);
  let turn = $derived((size?.rotation ?? 0) as Turn);
  let dims = $derived(size ? unturned(size.width, size.height, turn) : { u: 595, v: 842 });
  let url = $state<string | null>(null);
  let failed = $state(false);
  let frame: HTMLElement | undefined = $state();
  let live = $state('');

  $effect(() => {
    const p = redact.page, z = redact.zoom, file = redact.file;
    url = null; failed = false;
    let on = true;
    session.page(file, p, z === 'fit' ? 1600 : 2400).then((u) => { if (on) { url = u; failed = !u; } });
    return () => { on = false; };
  });

  let onPage = $derived(redact.marks.filter((m) => m.page === redact.page));
  let proposed = $derived(redact.proposed.filter((m) => m.page === redact.page));
  const boxOf = (r: Rect) => rectToView(r, dims.u, dims.v, turn);
  /** One box round all of a mark's rects, and each rect inside it, as percentages of that box. */
  function layout(m: UiMark) {
    const boxes = m.rects.map(boxOf);
    const left = Math.min(...boxes.map((b) => b.left)), top = Math.min(...boxes.map((b) => b.top));
    const right = Math.max(...boxes.map((b) => b.left + b.width)), bottom = Math.max(...boxes.map((b) => b.top + b.height));
    const w = right - left || 1e-6, h = bottom - top || 1e-6;
    return {
      left, top, width: right - left, height: bottom - top,
      inner: boxes.map((b) => ({ left: (b.left - left) / w, top: (b.top - top) / h, width: b.width / w, height: b.height / h })),
    };
  }
  const pct = (n: number) => `${(n * 100).toFixed(3)}%`;
  const index = (m: UiMark) => redact.marks.indexOf(m) + 1;
  function label(m: UiMark): string {
    const n = `Mark ${index(m)} of ${redact.marks.length}.`;
    if (m.kind === 'word') return `${n} The words \u2018${m.text ?? m.word}\u2019 on page ${m.page + 1}.`;
    const r = m.rects[0];
    return `${n} Area on page ${m.page + 1}, ${mm(r[2] - r[0])} by ${mm(r[3] - r[1])} millimetres. Arrow keys move it, Alt and arrows resize it, Delete removes it.`;
  }

  // ---- Drawing an area ----
  let draft = $state<ViewBox | null>(null);
  let origin: { x: number; y: number } | null = null;
  const MIN = 24;
  const at = (e: PointerEvent) => {
    const b = frame!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), y: Math.min(1, Math.max(0, (e.clientY - b.top) / b.height)), w: b.width, h: b.height };
  };
  function down(e: PointerEvent) {
    if (redact.tool !== 'area' || e.button !== 0 || (e.target as HTMLElement).closest('.sc-mark')) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const p = at(e);
    origin = { x: p.x, y: p.y };
    draft = { left: p.x, top: p.y, width: 0, height: 0 };
  }
  function move(e: PointerEvent) {
    if (!origin) return;
    const p = at(e);
    draft = { left: Math.min(origin.x, p.x), top: Math.min(origin.y, p.y), width: Math.abs(p.x - origin.x), height: Math.abs(p.y - origin.y) };
  }
  async function up(e: PointerEvent) {
    if (!origin || !draft) return;
    const p = at(e), box = draft;
    origin = null; draft = null;
    if (box.width * p.w >= MIN && box.height * p.h >= MIN) {
      const id = session.addArea(redact.page, viewToRect(box, dims.u, dims.v, turn));
      await focusMark(id);
    }
  }
  async function focusMark(id: string) {
    await tick();
    frame?.querySelector<HTMLElement>(`[data-mark="${CSS.escape(id)}"]`)?.focus();
  }

  /** Puts focus on a mark of the page being shown (after Go to in the marks panel). */
  export function focusOn(id: string) { return focusMark(id); }

  /** "Add an area": 30% wide and 10% tall, in the middle of the page, and focused. */
  export async function addArea() {
    const id = session.addArea(redact.page, viewToRect({ left: 0.35, top: 0.45, width: 0.3, height: 0.1 }, dims.u, dims.v, turn));
    await focusMark(id);
  }

  function key(e: KeyboardEvent, m: UiMark) {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      session.removeMark(m.id);
      live = 'Mark removed.';
      return;
    }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key as 'ArrowLeft'];
    if (!d || m.kind !== 'area') return;
    e.preventDefault();
    const step = e.shiftKey ? 0.05 : 0.01;
    const b = boxOf(m.rects[0]);
    const next: ViewBox = e.altKey
      ? { left: b.left, top: b.top, width: Math.max(0.01, Math.min(1 - b.left, b.width + d[0] * step)), height: Math.max(0.01, Math.min(1 - b.top, b.height + d[1] * step)) }
      : { left: Math.min(1 - b.width, Math.max(0, b.left + d[0] * step)), top: Math.min(1 - b.height, Math.max(0, b.top + d[1] * step)), width: b.width, height: b.height };
    session.setMarkRects(m.id, [viewToRect(next, dims.u, dims.v, turn)]);
    // One history step for a run of keys.
    clearTimeout(settle);
    settle = setTimeout(() => session.commitMark(), 600);
  }
  let settle: ReturnType<typeof setTimeout>;

  // ---- Moving between pages ----
  function pageKey(e: KeyboardEvent) {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'PageDown') { e.preventDefault(); go(redact.page + 1); }
    if (e.key === 'PageUp') { e.preventDefault(); go(redact.page - 1); }
  }
  function go(n: number) {
    session.setPage(n);
    const p = session.redact!.page;
    const k = session.redact!.marks.filter((m) => m.page === p).length;
    live = `Page ${p + 1} of ${redact.sizes.length}. ${plural(k, 'mark')}.`;
  }
  let jump = $state('');
  const total = $derived(redact.sizes.length);

  // The page's width in CSS pixels at 100%: a point is 1/72 inch and a CSS pixel 1/96.
  let width = $derived(redact.zoom === 'fit' ? '100%' : `${(size?.width ?? 595) * (96 / 72) * (redact.zoom === '150' ? 1.5 : 1)}px`);
</script>

<div class="sc-stage-head">
  <h3 class="sc-stage-title" id="page-heading">Page <span class="sc-fig">{redact.page + 1}</span> of <span class="sc-fig">{total}</span></h3>
  <div class="sc-stage-nav">
    <button type="button" class="sc-pp-icon-btn" disabled={redact.page <= 0} onclick={() => go(redact.page - 1)} aria-label="Previous page"><Icon name="chevron" class="sc-stage-prev" /></button>
    <button type="button" class="sc-pp-icon-btn" disabled={redact.page >= total - 1} onclick={() => go(redact.page + 1)} aria-label="Next page"><Icon name="chevron" class="sc-stage-next" /></button>
    <form class="sc-stage-go" onsubmit={(e) => { e.preventDefault(); const n = parseInt(jump, 10); if (n >= 1 && n <= total) go(n - 1); jump = ''; }}>
      <label class="sc-small sc-muted" for="sc-go">Go to</label>
      <input id="sc-go" class="sc-pp-input" inputmode="numeric" autocomplete="off" size="3" bind:value={jump} />
    </form>
    <div class="sc-seg sc-seg--sm" role="group" aria-label="Zoom">
      {#each [['fit', 'Fit'], ['100', '100%'], ['150', '150%']] as [z, l] (z)}
        <button type="button" aria-pressed={redact.zoom === z} onclick={() => session.setZoom(z as 'fit')}>{l}</button>
      {/each}
    </div>
    <label class="sc-stage-preview sc-small">
      <input type="checkbox" checked={redact.preview} onchange={(e) => { session.setPreview(e.currentTarget.checked); live = e.currentTarget.checked ? 'Preview on.' : 'Preview off.'; }} />
      Show as it will look
    </label>
  </div>
</div>

<div class="sc-stage-tools" role="group" aria-label="Mark tools">
  <button type="button" class="sc-btn sc-btn--sm sc-btn--secondary" aria-pressed={redact.tool === 'area'} onclick={() => session.setTool('area')}><Icon name="marker" />Mark an area</button>
  <button type="button" class="sc-btn sc-btn--sm sc-btn--secondary" aria-pressed={redact.tool === 'find'} onclick={() => session.setTool('find')}><Icon name="search" />Find words</button>
  <button type="button" class="sc-btn sc-btn--sm sc-btn--secondary" onclick={addArea}><Icon name="plus" />Add an area</button>
  <button type="button" class="sc-quiet" onclick={() => session.undo()} disabled={!session.canUndo}>Undo</button>
  <button type="button" class="sc-quiet" onclick={() => session.redo()} disabled={!session.canRedo}>Redo</button>
</div>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="sc-stage" role="group" aria-label="Page {redact.page + 1} of {total}. {plural(onPage.length, 'mark')} on this page." tabindex="0" onkeydown={pageKey}>
  <!-- The pointer handlers draw an area; keyboard users have "Add an area" and the marks panel. -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="sc-stage-frame" class:sc-stage-frame--draw={redact.tool === 'area'} bind:this={frame}
    style:width style:aspect-ratio="{size?.width ?? 595} / {size?.height ?? 842}"
    onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={() => { origin = null; draft = null; }}
  >
    {#if url}<img src={url} alt="Page {redact.page + 1} of {total}. {plural(onPage.length, 'mark')} on this page." draggable="false" />
    {:else}<div class="sc-stage-blank">{failed ? 'This page could not be drawn.' : `Drawing page ${redact.page + 1}…`}</div>{/if}

    {#each proposed as m (m.id)}
      {#each m.rects as r, k (k)}
        {@const b = boxOf(r)}
        <span class="sc-prop" aria-hidden="true" style:left={pct(b.left)} style:top={pct(b.top)} style:width={pct(b.width)} style:height={pct(b.height)}></span>
      {/each}
    {/each}

    <div class="sc-marks" role="group" aria-label="Marks on this page">
      {#each onPage as m (m.id)}
        {@const l = layout(m)}
        <div
          class="sc-mark" class:sc-mark--black={redact.preview} role="button" tabindex={m === onPage[0] ? 0 : -1} data-mark={m.id}
          aria-label={label(m)} style:left={pct(l.left)} style:top={pct(l.top)} style:width={pct(l.width)} style:height={pct(l.height)}
          onkeydown={(e) => key(e, m)}
        >
          {#each l.inner as r, k (k)}
            <span class="sc-mark-r" style:left={pct(r.left)} style:top={pct(r.top)} style:width={pct(r.width)} style:height={pct(r.height)}></span>
          {/each}
        </div>
      {/each}
    </div>
    {#if draft}
      <span class="sc-draft" aria-hidden="true" style:left={pct(draft.left)} style:top={pct(draft.top)} style:width={pct(draft.width)} style:height={pct(draft.height)}></span>
    {/if}
  </div>
</div>
<p class="sc-vh" role="status">{live}</p>

<style>
  /* Marks sit on white paper, so their edges are their own colours (they must meet 3:1 there):
     Ink for a mark, Royal for a found word that is not a mark yet. */
  .sc-stage-frame { --sc-redact-edge: #0a0a0f; --sc-redact-fill: color-mix(in srgb, #f6c343 35%, transparent); --sc-redact-proposed: #5636d6; --sc-redact-proposed-fill: color-mix(in srgb, #7959ec 18%, transparent); }
  .sc-stage-head { display: grid; gap: var(--sc-space-xs); padding: var(--sc-space-md) var(--sc-space-lg) 0; }
  .sc-stage-title { font-size: var(--sc-font-size-lead); font-weight: var(--sc-font-weight-bold); }
  .sc-stage-nav { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-xs) var(--sc-space-sm); }
  .sc-stage-nav :global(.sc-stage-prev) { rotate: 90deg; }
  .sc-stage-nav :global(.sc-stage-next) { rotate: -90deg; }
  .sc-stage-go { display: inline-flex; align-items: center; gap: var(--sc-space-xs); }
  .sc-stage-go input { width: 4rem; text-align: center; }
  .sc-stage-preview { display: inline-flex; align-items: center; gap: var(--sc-space-xs); min-height: var(--sc-size-control-md); }
  .sc-stage-tools { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-xs) var(--sc-space-sm); padding: var(--sc-space-sm) var(--sc-space-lg) 0; }
  .sc-stage-tools :global(.sc-btn[aria-pressed='true']) { background: var(--sc-pill-bg-selected); border-color: var(--sc-pill-border-selected); color: var(--sc-pill-text-selected); }
  .sc-stage { padding: var(--sc-space-md) var(--sc-space-lg) var(--sc-space-xl); overflow-x: auto; }
  .sc-stage:focus-visible { outline: var(--sc-focus-width) solid var(--sc-focus-ring); outline-offset: calc(-1 * var(--sc-focus-width)); }
  .sc-stage-frame {
    position: relative; margin-inline: auto; max-width: none; background: #fff;
    box-shadow: 0 0 0 var(--sc-size-hairline) var(--sc-border-subtle); user-select: none; -webkit-user-select: none;
  }
  .sc-stage-frame--draw { cursor: crosshair; touch-action: none; }
  .sc-stage-frame img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; pointer-events: none; }
  .sc-stage-blank { position: absolute; inset: 0; display: grid; place-items: center; color: #4a4560; background: #f4f3f8; text-align: center; padding: var(--sc-space-md); }
  .sc-marks { position: absolute; inset: 0; pointer-events: none; }
  .sc-mark { position: absolute; pointer-events: auto; outline: none; }
  .sc-mark-r {
    position: absolute; box-sizing: border-box; border: 2px solid var(--sc-redact-edge); background: var(--sc-redact-fill);
  }
  .sc-mark--black .sc-mark-r { background: #000; border-color: #000; }
  .sc-mark:focus-visible { outline: 3px solid var(--sc-redact-proposed); outline-offset: 3px; }
  .sc-prop { position: absolute; box-sizing: border-box; border: 2px dashed var(--sc-redact-proposed); background: var(--sc-redact-proposed-fill); pointer-events: none; }
  .sc-draft { position: absolute; box-sizing: border-box; border: 2px solid var(--sc-redact-edge); background: var(--sc-redact-fill); pointer-events: none; }
  @media (max-width: 719px) {
    .sc-stage-head, .sc-stage-tools, .sc-stage { padding-inline: var(--sc-space-md); }
  }
</style>
