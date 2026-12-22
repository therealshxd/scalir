<script lang="ts">
  // The pages as a grid: a listbox of cards, one tab stop, arrow keys inside. Every way to move a
  // page works without dragging (buttons in the toolbar, Alt + Arrow here); drag is the quick path
  // for a pointer. Up to 1,500 pages every card is in the page and only the pictures are drawn on
  // demand; above that only the rows near the screen are, and the rest is an empty space of the
  // right height, so the scroll bar and Go to page still work.
  import { tick, untrack } from 'svelte';
  import type { PagesSession } from '../pagesSession.svelte';
  import { cardLabel } from '../pagesModel';
  import PageCard from './PageCard.svelte';

  interface Props {
    pages: PagesSession;
    /** Pixel widths of the three zoom levels. */
    onPreview: (key: number) => void;
    onEscape: () => void;
    /** A file hovered or focused in the list: its pages are outlined. */
    markedFile: number | null;
    toolbarHeight: number;
    grid?: HTMLElement;
  }
  let { pages, onPreview, onEscape, markedFile, toolbarHeight, grid = $bindable() }: Props = $props();

  const uid = $props.id();
  const WIDTHS = { s: 104, m: 148, l: 220 } as const;
  const PAD = 8, GAP = 16, LINE = 22, SRCLINE = 18;
  const WINDOW_ABOVE = 1500;

  let items = $derived(pages.items);
  let n = $derived(items.length);
  let w = $derived(WIDTHS[pages.zoom]);
  let multi = $derived(pages.fileCount > 1);
  let paperH = $derived(Math.round(w * 1.3));
  let cardW = $derived(w + PAD * 2);
  let cardH = $derived(paperH + LINE + (multi ? SRCLINE : 0) + PAD * 2 + 4);
  let rowH = $derived(cardH + GAP);

  // Columns, from the width the grid has.
  let boxW = $state(0);
  let cols = $derived(Math.max(1, Math.floor((boxW + GAP) / (cardW + GAP))));
  let rows = $derived(Math.ceil(n / cols));
  let windowed = $derived(n > WINDOW_ABOVE);

  // Which page is the tab stop.
  let active = $state<number | null>(null);
  let activeIdx = $derived(Math.max(0, items.findIndex((it) => it.key === active)));
  $effect(() => {
    // Keep the tab stop on a page that exists.
    if (n && (active === null || !items.some((it) => it.key === active))) active = items[0].key;
    if (!n) active = null;
  });

  // ---- Where the scrolling is ----
  let scroller: HTMLElement | Window = window;
  let scrollTop = $state(0);
  let viewH = $state(800);
  function findScroller(el: HTMLElement | undefined): HTMLElement | null {
    for (let p = el?.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY;
      if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p;
      if ((o === 'auto' || o === 'scroll') && p.classList.contains('sc-pane')) return p;
    }
    return null;
  }
  function measure() {
    if (!grid) return;
    const box = grid.getBoundingClientRect();
    const root = scroller instanceof Window ? { top: 0, height: innerHeight } : (() => { const r = (scroller as HTMLElement).getBoundingClientRect(); return { top: r.top, height: r.height }; })();
    scrollTop = root.top - box.top; // how far down the grid the top of the view is
    viewH = root.height;
  }
  $effect(() => {
    if (!grid) return;
    const el = grid;
    const ro = new ResizeObserver(() => { boxW = el.clientWidth; measure(); });
    ro.observe(el);
    boxW = el.clientWidth;
    let on: () => void = () => {};
    const attach = () => {
      on();
      const s = findScroller(el);
      scroller = s ?? window;
      const fn = () => measure();
      (s ?? window).addEventListener('scroll', fn, { passive: true });
      window.addEventListener('resize', fn);
      on = () => { (s ?? window).removeEventListener('scroll', fn); window.removeEventListener('resize', fn); };
      measure();
    };
    attach();
    const mq = matchMedia('(max-width: 1119px)');
    mq.addEventListener('change', attach);
    return () => { ro.disconnect(); on(); mq.removeEventListener('change', attach); };
  });

  // Rows to put in the page: all of them, or the ones near the view.
  let firstRow = $derived(windowed ? Math.max(0, Math.floor(scrollTop / rowH) - 3) : 0);
  let lastRow = $derived(windowed ? Math.min(rows - 1, Math.ceil((scrollTop + viewH) / rowH) + 3) : rows - 1);
  let shown = $derived(items.slice(firstRow * cols, (lastRow + 1) * cols));
  let activeShown = $derived(activeIdx >= firstRow * cols && activeIdx < (lastRow + 1) * cols);

  // ---- Pictures on demand ----
  // One observer for every card; a card within about three screens of the view asks for its picture.
  let observer: IntersectionObserver | null = null;
  $effect(() => {
    void scroller; void n;
    observer?.disconnect();
    if (!grid) return;
    const root = scroller instanceof Window ? null : (scroller as HTMLElement);
    observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        const f = Number(el.dataset.file), p = Number(el.dataset.page);
        if (e.isIntersecting) pages.want(f, p); else pages.unwant(f, p);
      }
    }, { root, rootMargin: '300% 0px' });
    const watch = () => grid?.querySelectorAll<HTMLElement>('[role="option"]').forEach((c) => observer!.observe(c));
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(grid, { childList: true, subtree: true });
    return () => { mo.disconnect(); observer?.disconnect(); };
  });

  // ---- Focus ----
  const cardEl = (key: number) => grid?.querySelector<HTMLElement>(`[data-key="${key}"]`) ?? null;
  async function focusKey(key: number) {
    const idx = items.findIndex((it) => it.key === key);
    if (idx < 0) return;
    active = key;
    if (windowed && !(idx >= firstRow * cols && idx < (lastRow + 1) * cols)) await scrollToIndex(idx);
    await tick();
    const el = cardEl(key);
    el?.focus({ preventScroll: !!el });
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  async function scrollToIndex(idx: number) {
    if (!grid) return;
    const top = Math.floor(idx / cols) * rowH;
    const box = grid.getBoundingClientRect();
    if (scroller instanceof Window) scroller.scrollBy({ top: box.top + top - toolbarHeight - GAP });
    else (scroller as HTMLElement).scrollBy({ top: box.top - (scroller as HTMLElement).getBoundingClientRect().top + top - toolbarHeight - GAP });
    measure();
    await tick();
  }
  $effect(() => {
    const req = pages.focusReq;
    untrack(() => { if (req.n && req.key !== null) void focusKey(req.key); });
  });
  /** Go to page n: scrolls and focuses. */
  export function goTo(position: number) {
    const it = items[Math.min(n, Math.max(1, position)) - 1];
    if (it) void focusKey(it.key);
  }

  function onFocusIn(e: FocusEvent) {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[role="option"]');
    if (el) active = Number(el.dataset.key);
    else if (e.target === grid && n) void focusKey(items[activeIdx].key);
  }

  // ---- Keys ----
  function acting(): number[] {
    // The selection, or the focused page when nothing is selected.
    if (!pages.selected.size && active !== null) pages.toggle(active);
    return [...pages.selected];
  }
  function onKeydown(e: KeyboardEvent) {
    const card = (e.target as HTMLElement).closest<HTMLElement>('[role="option"]');
    if (!card) return;
    const key = Number(card.dataset.key);
    const idx = items.findIndex((it) => it.key === key);
    const mod = e.ctrlKey || e.metaKey;
    const go = (to: number) => {
      const t = Math.min(n - 1, Math.max(0, to));
      e.preventDefault();
      if (e.shiftKey && !e.altKey) { pages.extendTo(items[t].key); }
      void focusKey(items[t].key);
    };
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols };
    if (e.key in step && !mod) {
      if (e.altKey) {
        e.preventDefault();
        acting();
        pages.move(step[e.key]);
        void tick().then(() => focusKey(key));
        return;
      }
      if (e.shiftKey && pages.selected.size === 0) pages.toggle(key);
      return go(idx + step[e.key]);
    }
    switch (e.key) {
      case 'Home': if (e.altKey) { e.preventDefault(); acting(); pages.moveTo('start'); void tick().then(() => focusKey(key)); return; } return go(0);
      case 'End': if (e.altKey) { e.preventDefault(); acting(); pages.moveTo('end'); void tick().then(() => focusKey(key)); return; } return go(n - 1);
      case 'PageUp': return go(idx - cols * Math.max(1, Math.floor(viewH / rowH)));
      case 'PageDown': return go(idx + cols * Math.max(1, Math.floor(viewH / rowH)));
      case ' ': e.preventDefault(); pages.toggle(key); return;
      case 'Enter': e.preventDefault(); onPreview(key); return;
      case 'Escape': e.preventDefault(); onEscape(); return;
      case 'Delete': case 'Backspace': e.preventDefault(); acting(); pages.deleteSelected(); return;
      case 'a': case 'A': if (mod) { e.preventDefault(); pages.selectAll(); return; } break;
      case 'z': case 'Z': if (mod) { e.preventDefault(); if (e.shiftKey) pages.redo(); else pages.undo(); return; } break;
      case 'y': case 'Y': if (mod) { e.preventDefault(); pages.redo(); return; } break;
    }
    // R and Shift + R turn the pages. Only while a page has focus, so no shortcut is global.
    if (!mod && !e.altKey && (e.key === 'r' || e.key === 'R')) {
      e.preventDefault();
      acting();
      pages.rotate(e.key === 'R' ? -90 : 90);
    }
  }

  // ---- Click and drag ----
  let drag = $state<{ keys: Set<number>; label: string; x: number; y: number } | null>(null);
  let dropAt = $state<number | null>(null);
  let press: { key: number; x: number; y: number; id: number; touch: boolean; timer: number | null; started: boolean } | null = null;
  let swallowClick = false;
  let raf = 0;

  function onPointerDown(e: PointerEvent) {
    if (e.button !== 0 || !e.isPrimary) return;
    const card = (e.target as HTMLElement).closest<HTMLElement>('[role="option"]');
    if (!card) return;
    const key = Number(card.dataset.key);
    const touch = e.pointerType === 'touch';
    press = { key, x: e.clientX, y: e.clientY, id: e.pointerId, touch, timer: null, started: false };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    if (touch) press.timer = window.setTimeout(() => { if (press) { beginDrag(e.clientX, e.clientY); navigator.vibrate?.(10); } }, 400);
  }
  function beginDrag(x: number, y: number) {
    if (!press || press.started) return;
    press.started = true;
    const keys = pages.selected.has(press.key) ? new Set(pages.selected) : new Set([press.key]);
    drag = { keys, label: keys.size === 1 ? 'Moving 1 page' : `Moving ${keys.size} pages`, x, y };
    autoscroll();
  }
  function dropIndexAt(x: number, y: number): number {
    if (!grid) return 0;
    const box = grid.getBoundingClientRect();
    const col = Math.min(cols - 1, Math.max(0, Math.floor((x - box.left) / (cardW + GAP))));
    const row = Math.max(0, Math.floor((y - box.top) / rowH));
    const i = row * cols + col;
    const inCard = (x - box.left) - col * (cardW + GAP) > cardW / 2;
    return Math.min(n, Math.max(0, i + (inCard ? 1 : 0)));
  }
  function onPointerMove(e: PointerEvent) {
    if (!press || e.pointerId !== press.id) return;
    const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
    if (!press.started) {
      if (press.touch) { if (moved > 8 && press.timer) { clearTimeout(press.timer); press = null; window.removeEventListener('pointermove', onPointerMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onCancel); } return; }
      if (moved < 6) return;
      beginDrag(e.clientX, e.clientY);
    }
    if (drag) { drag = { ...drag, x: e.clientX, y: e.clientY }; dropAt = dropIndexAt(e.clientX, e.clientY); }
  }
  const onUp = (e: PointerEvent) => endPress(e, false);
  const onCancel = (e: PointerEvent) => endPress(e, true);
  function endPress(e: PointerEvent, cancelled: boolean) {
    if (!press || e.pointerId !== press.id) return;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    if (press.timer) clearTimeout(press.timer);
    const was = press;
    press = null;
    cancelAnimationFrame(raf);
    if (was.started && drag) {
      const keys = drag.keys;
      const at = dropAt;
      drag = null; dropAt = null;
      swallowClick = true;
      setTimeout(() => (swallowClick = false), 0);
      if (!cancelled && at !== null) {
        const before = items.slice(at).find((it) => !keys.has(it.key));
        pages.drop(keys, before ? before.key : null);
        const first = [...keys][0];
        void tick().then(() => focusKey(first));
      }
    }
  }
  /** The pane scrolls while a page is held near its top or bottom edge. */
  function autoscroll() {
    const tick = () => {
      if (!drag) return;
      const top = scroller instanceof Window ? 0 : (scroller as HTMLElement).getBoundingClientRect().top;
      const h = scroller instanceof Window ? innerHeight : (scroller as HTMLElement).clientHeight;
      const edge = 64;
      const y = drag.y - top;
      const dy = y < edge + toolbarHeight ? -Math.ceil((edge + toolbarHeight - y) / 6) : y > h - edge ? Math.ceil((y - (h - edge)) / 6) : 0;
      if (dy) {
        if (scroller instanceof Window) scroller.scrollBy({ top: dy }); else (scroller as HTMLElement).scrollBy({ top: dy });
        dropAt = dropIndexAt(drag.x, drag.y);
        measure();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  function onClick(e: MouseEvent) {
    if (swallowClick) { swallowClick = false; return; }
    const card = (e.target as HTMLElement).closest<HTMLElement>('[role="option"]');
    if (!card) return;
    const key = Number(card.dataset.key);
    pages.toggle(key, e.shiftKey ? 'range' : (e.ctrlKey || e.metaKey) ? 'add' : 'one');
    active = key;
    card.focus({ preventScroll: true });
  }
  // While a touch drag is held the page must not scroll under the finger.
  $effect(() => {
    if (!grid) return;
    const el = grid;
    const stop = (e: TouchEvent) => { if (drag) e.preventDefault(); };
    el.addEventListener('touchmove', stop, { passive: false });
    return () => el.removeEventListener('touchmove', stop);
  });

  // Where the drop bar is: at the leading edge of the card the pages will land before.
  let bar = $derived.by(() => {
    if (dropAt === null) return null;
    const i = Math.min(dropAt, n);
    const atEnd = i === n && n > 0;
    const j = atEnd ? n - 1 : i;
    const col = j % cols, row = Math.floor(j / cols);
    return { x: col * (cardW + GAP) + (atEnd ? cardW + GAP / 2 : -GAP / 2), y: row * rowH };
  });

  let hint = $derived(windowed ? `${n.toLocaleString('en-GB')} pages. Only the pages near the screen are drawn.` : '');
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex, a11y_click_events_have_key_events -->
<div
  bind:this={grid}
  class="sc-pgrid"
  class:sc-pgrid--drag={!!drag}
  role="listbox"
  aria-multiselectable="true"
  aria-orientation="horizontal"
  aria-label="Pages, {n}"
  aria-describedby={hint ? `${uid}-hint` : undefined}
  tabindex={n && !activeShown ? 0 : -1}
  style:--sc-pw="{cardW}px" style:--sc-ph="{paperH}px" style:--sc-pline="{LINE}px" style:--sc-psrcline="{SRCLINE}px"
  style:--sc-pad="{PAD}px" style:--sc-pcard-h="{cardH}px" style:--sc-gap="{GAP}px" style:--sc-cols={cols}
  style:--sc-toolbar-h="{toolbarHeight}px"
  style:padding-block-start="{firstRow * rowH}px"
  style:padding-block-end="{windowed ? Math.max(0, rows - 1 - lastRow) * rowH : 0}px"
  onkeydown={onKeydown}
  onfocusin={onFocusIn}
  onclick={onClick}
  onpointerdown={onPointerDown}
>
  {#each shown as it, k (it.key)}
    {@const pos = firstRow * cols + k + 1}
    {@const file = pages.fileOf(it.file)}
    {@const sel = pages.selected.has(it.key)}
    {@const partNo = pages.saveAs === 'several' && it.cut ? pages.parts.findIndex((p) => p.first === pos) + 1 : undefined}
    <PageCard
      id="{uid}-c{it.key}"
      keyId={it.key}
      position={pos}
      label={cardLabel(it, pos, n, file, { selected: sel, showSource: multi, partNo })}
      selected={sel}
      tabbable={it.key === active}
      rotate={it.rotate}
      source={multi ? (file?.name ?? '') : ''}
      thumb={pages.thumb(it.file, it.page)}
      size={pages.sizeOf(it.file, it.page)}
      {partNo}
      ghost={!!drag?.keys.has(it.key)}
      file={it.file}
      page={it.page}
      marked={markedFile === it.file}
    />
  {/each}
  {#if bar}<span class="sc-pbar" aria-hidden="true" style:inset-inline-start="{bar.x}px" style:inset-block-start="{bar.y}px" style:height="{cardH}px"></span>{/if}
</div>
{#if hint}<p class="sc-small sc-muted" id="{uid}-hint">{hint}</p>{/if}
{#if drag}<div class="sc-pghost sc-small" style:inset-inline-start="{drag.x + 12}px" style:inset-block-start="{drag.y + 12}px" aria-hidden="true">{drag.label}</div>{/if}

<style>
  .sc-pgrid {
    position: relative; box-sizing: border-box;
    display: grid; grid-template-columns: repeat(var(--sc-cols), var(--sc-pw)); gap: var(--sc-gap);
    justify-content: start; align-content: start;
    outline: none; padding-inline: 0;
  }
  .sc-pgrid:focus-visible { outline: var(--sc-focus-width) solid var(--sc-focus-ring); outline-offset: var(--sc-focus-offset); }
  .sc-pgrid--drag { cursor: grabbing; }
  .sc-pbar {
    position: absolute; width: var(--sc-space-3xs); background: var(--sc-drop-bar-border);
    border-radius: var(--sc-radius-pill); pointer-events: none; z-index: 2;
  }
  .sc-pghost {
    position: fixed; z-index: 20; pointer-events: none;
    padding: var(--sc-space-3xs) var(--sc-space-xs); border-radius: var(--sc-radius-pill);
    background: var(--sc-action-primary); color: var(--sc-text-on-action); font-weight: var(--sc-font-weight-bold);
  }
</style>
