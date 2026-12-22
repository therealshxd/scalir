<script lang="ts">
  // One page in the grid: the page as white paper, its number under it in figures and, when more
  // than one file is in the document, the file it came from. A selected card has a tick as well as
  // a heavier edge, so the state never rests on colour alone; a turned page says how far. The card
  // is an option of the grid's listbox: its name carries everything, so the picture is decoration.
  import Icon from '../ui/Icon.svelte';
  import FileName from '../ui/FileName.svelte';

  interface Props {
    id: string;
    keyId: number;
    position: number;
    label: string;
    selected: boolean;
    tabbable: boolean;
    rotate: number;
    source: string;
    thumb?: { url: string | null; w: number; h: number };
    /** The page's own size in points, for the skeleton before the picture arrives. */
    size?: { width: number; height: number };
    partNo?: number;
    ghost?: boolean;
    file: number;
    page: number;
    /** Highlights the card while its file is hovered or focused in the list. */
    marked?: boolean;
  }
  let { id, keyId, position, label, selected, tabbable, rotate, source, thumb, size, partNo, ghost = false, file, page, marked = false }: Props = $props();

  let sideways = $derived(rotate % 180 !== 0);
  // Width over height of the page as it is drawn now (its picture, or its size, or a letter's).
  let ratio = $derived.by(() => {
    const t = thumb && thumb.w > 0 && thumb.h > 0 ? thumb.w / thumb.h : size && size.width > 0 && size.height > 0 ? size.width / size.height : 0.77;
    return sideways ? 1 / t : t;
  });
</script>

<div
  {id}
  role="option"
  class="sc-pcard"
  class:sc-pcard--selected={selected}
  class:sc-pcard--ghost={ghost}
  class:sc-pcard--marked={marked}
  class:sc-pcard--cut={partNo !== undefined}
  aria-selected={selected}
  aria-label={label}
  tabindex={tabbable ? 0 : -1}
  data-key={keyId}
  data-file={file}
  data-page={page}
>
  {#if partNo !== undefined}<span class="sc-pcard-part sc-small" aria-hidden="true"><Icon name="scissors" />Part {partNo}</span>{/if}
  <span class="sc-ppaper-box" aria-hidden="true">
    <span class="sc-ppaper" class:sc-ppaper--blank={!thumb?.url} style:aspect-ratio={ratio} style:width="min(100%, calc(var(--sc-ph) * {ratio}))">
      {#if thumb?.url}
        <img
          src={thumb.url} alt="" draggable="false" decoding="async"
          style:width={sideways ? '100cqh' : '100cqw'} style:height={sideways ? '100cqw' : '100cqh'}
          style:transform="translate(-50%, -50%) rotate({rotate}deg)"
        />
      {:else if thumb}
        <span class="sc-pnone sc-small"><Icon name="doc" />No preview</span>
      {/if}
    </span>
    {#if selected}<span class="sc-ptick"><Icon name="check" /></span>{/if}
    {#if rotate}<span class="sc-pchip sc-fig sc-small">{rotate}°</span>{/if}
  </span>
  <span class="sc-pnum sc-fig" aria-hidden="true">{position}</span>
  {#if source}<span class="sc-psrc sc-small sc-muted" aria-hidden="true"><FileName name={source} /></span>{/if}
</div>

<style>
  .sc-pcard {
    position: relative; box-sizing: border-box;
    display: grid; grid-template-rows: var(--sc-ph) var(--sc-pline) auto; align-content: start; justify-items: center;
    gap: var(--sc-space-3xs);
    width: var(--sc-pw); height: var(--sc-pcard-h);
    padding: var(--sc-pad);
    border-radius: var(--sc-radius-md);
    background: var(--sc-surface-clear);
    outline: none; cursor: pointer; user-select: none; -webkit-user-select: none;
    touch-action: pan-y;
    scroll-margin-block: var(--sc-toolbar-h, 0px) var(--sc-space-md);
    content-visibility: auto; contain-intrinsic-size: var(--sc-pw) var(--sc-pcard-h);
  }
  .sc-pcard--selected { background: var(--sc-surface-selected); }
  .sc-pcard--ghost { opacity: 0.45; }
  .sc-pcard--marked { box-shadow: 0 0 0 var(--sc-size-hairline) var(--sc-border-control); }
  .sc-pcard:focus-visible { outline: var(--sc-focus-width) solid var(--sc-focus-ring); outline-offset: var(--sc-focus-offset); }
  .sc-pcard--cut::before {
    content: ''; position: absolute; inset-block: 0; inset-inline-start: calc(var(--sc-gap) / -2 - var(--sc-space-3xs) / 2);
    width: var(--sc-space-3xs); background: var(--sc-drop-bar-border); border-radius: var(--sc-radius-pill);
  }
  .sc-pcard-part {
    position: absolute; inset-block-start: var(--sc-space-3xs); inset-inline-start: var(--sc-space-2xs); z-index: 1;
    display: inline-flex; align-items: center; gap: var(--sc-space-3xs);
    padding: 0 var(--sc-space-2xs); border-radius: var(--sc-radius-pill);
    background: var(--sc-surface-panel); color: var(--sc-text-primary); font-weight: var(--sc-font-weight-bold);
  }
  .sc-pcard-part :global(.sc-icon) { width: 0.9em; height: 0.9em; }

  .sc-ppaper-box { position: relative; display: grid; place-items: center; width: 100%; height: var(--sc-ph); min-width: 0; }
  .sc-ppaper {
    position: relative; display: block; container-type: size; max-height: 100%;
    background: #fff; border-radius: var(--sc-radius-sm); overflow: hidden;
    box-shadow: 0 0 0 var(--sc-size-hairline) var(--sc-border-subtle);
  }
  .sc-ppaper--blank { background: var(--sc-surface-sunken); }
  .sc-pcard:hover .sc-ppaper { box-shadow: 0 0 0 var(--sc-size-hairline) var(--sc-border-control); }
  .sc-pcard--selected .sc-ppaper, .sc-pcard--selected:hover .sc-ppaper { box-shadow: 0 0 0 2px var(--sc-border-selected); }
  .sc-ppaper img { position: absolute; inset-block-start: 50%; inset-inline-start: 50%; display: block; object-fit: fill; pointer-events: none; }
  .sc-pnone { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: var(--sc-space-3xs); color: var(--sc-text-muted); text-align: center; }
  .sc-pnone :global(.sc-icon) { width: var(--sc-space-lg); height: var(--sc-space-lg); }

  .sc-ptick {
    position: absolute; inset-block-start: var(--sc-space-2xs); inset-inline-start: var(--sc-space-2xs);
    display: grid; place-items: center; width: 20px; height: 20px; border-radius: var(--sc-radius-pill);
    background: var(--sc-action-primary); color: var(--sc-text-on-action);
  }
  .sc-ptick :global(.sc-icon) { width: 14px; height: 14px; stroke-width: 3; }
  .sc-pchip {
    position: absolute; inset-block-end: var(--sc-space-2xs); inset-inline-end: var(--sc-space-2xs);
    padding: 0 var(--sc-space-2xs); border-radius: var(--sc-radius-pill);
    background: var(--sc-surface-panel); color: var(--sc-text-primary); font-weight: var(--sc-font-weight-bold);
  }
  .sc-pnum { font-size: var(--sc-font-size-small); font-weight: var(--sc-font-weight-semibold); line-height: var(--sc-pline); color: var(--sc-text-primary); }
  .sc-psrc { width: 100%; text-align: center; line-height: var(--sc-psrcline); overflow: hidden; }
  .sc-psrc :global(.sc-fname) { text-align: center; }
</style>
