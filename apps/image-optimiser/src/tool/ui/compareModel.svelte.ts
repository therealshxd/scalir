// The state behind a before and after view of one image, shared by the embed's compare dialog
// (Compare.svelte) and the full app's compare pane: the "before" picture (the original, or a
// decoded preview for HEIC and TIFF), the "after" picture, and this image's own quality, re-encoded
// in a worker. Call createCompare while a component initialises: its effects belong to that
// component and end with it (the worker is stopped and the picture URLs released).
import type { Options, OptimiseResult } from '../../core/types';
import { detectFormat, fmtFromMime } from '../../core/rules';
import { WorkerPool } from '../../lib/workerPool';

export interface CompareItem { name: string; bytes: Uint8Array; size: number }

const SHOWABLE: Record<string, string> = {
  jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif',
  gif: 'image/gif', bmp: 'image/bmp',
};

export const FORMAT_LABEL: Record<string, string> = { jpeg: 'JPG', png: 'PNG', webp: 'WebP', avif: 'AVIF' };

export const START_QUALITY = 80;

export interface CompareModel {
  readonly item: CompareItem;
  readonly baseline: OptimiseResult;
  readonly shown: OptimiseResult;          // the tweaked result if there is one, else the baseline
  readonly tweaked: OptimiseResult | null;
  readonly larger: boolean;                // the output shown is bigger than the original
  readonly fmtLabel: string;               // "WebP"
  readonly lossless: boolean;              // PNG: no quality to set
  readonly ratio: number;                  // the original's width over height
  readonly quality: number;
  readonly busy: boolean;
  readonly failed: boolean;
  readonly beforeUrl: string;
  readonly afterUrl: string;
  setQuality(v: number): void;             // debounced re-encode, newest wins
  reset(): void;
}

export function createCompare(item: CompareItem, baseline: OptimiseResult, baseOpts: Partial<Options>): CompareModel {
  let tweaked = $state<OptimiseResult | null>(null);
  const shown = $derived(tweaked ?? baseline);
  // Green means saved; an output bigger than the original reads amber.
  const larger = $derived(shown.newBytes > item.size);
  // Re-encode in the output's own format so only quality changes, never the format.
  const fmt = fmtFromMime(baseline.outType);
  const fmtLabel = FORMAT_LABEL[fmt] ?? fmt.toUpperCase();
  const lossless = fmt === 'png';
  const [ow, oh] = baseline.origDims;
  const ratio = ow > 0 && oh > 0 ? ow / oh : 4 / 3;

  let quality = $state(START_QUALITY);
  let busy = $state(false);
  let failed = $state(false);
  let beforeUrl = $state('');
  let afterUrl = $state('');
  let pool: WorkerPool | null = null;

  // The "before": the original bytes when the browser can show them, otherwise (HEIC, TIFF) a
  // preview decoded by a worker. The same worker re-encodes for the quality control.
  $effect(() => {
    const p = new WorkerPool(1);
    pool = p;
    let cancelled = false;
    let url = '';
    const inFmt = detectFormat(item.name, item.bytes);
    const mime = inFmt ? SHOWABLE[inFmt] : undefined;
    (async () => {
      if (mime) {
        url = URL.createObjectURL(new Blob([item.bytes as BlobPart], { type: mime }));
      } else {
        const r = await p.submit({ name: item.name, bytes: item.bytes, opts: {}, mode: 'preview' });
        if (cancelled || !r?.outBytes) return;
        url = URL.createObjectURL(new Blob([r.outBytes as BlobPart], { type: 'image/png' }));
      }
      if (!cancelled) beforeUrl = url;
    })();
    return () => {
      cancelled = true;
      p.terminate();
      pool = null;
      if (url) URL.revokeObjectURL(url);
    };
  });

  // The "after" follows whichever result is shown.
  $effect(() => {
    const r = shown;
    if (!r.outBytes) { afterUrl = ''; return; }
    const u = URL.createObjectURL(new Blob([r.outBytes as BlobPart], { type: r.outType }));
    afterUrl = u;
    return () => URL.revokeObjectURL(u);
  });

  // ---- Quality: debounced, newest wins ----
  let seq = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => () => clearTimeout(timer));

  function setQuality(v: number) {
    if (!Number.isFinite(v)) return;
    quality = Math.min(100, Math.max(1, Math.round(v)));
    clearTimeout(timer);
    timer = setTimeout(reencode, 200);
  }

  async function reencode() {
    if (lossless || !pool) return;
    const mine = ++seq;
    busy = true;
    failed = false;
    const r = await pool.submit({
      name: item.name, bytes: item.bytes,
      opts: { ...baseOpts, fixedQuality: quality, outputFormat: fmt },
    });
    if (mine !== seq) return;
    busy = false;
    if (r && r.status === 'ok') tweaked = r;
    else if (r) failed = true;
  }

  function reset() {
    clearTimeout(timer);
    seq++;
    busy = false;
    failed = false;
    tweaked = null;
    quality = START_QUALITY;
  }

  return {
    item, baseline,
    get shown() { return shown; },
    get tweaked() { return tweaked; },
    get larger() { return larger; },
    fmtLabel, lossless, ratio,
    get quality() { return quality; },
    get busy() { return busy; },
    get failed() { return failed; },
    get beforeUrl() { return beforeUrl; },
    get afterUrl() { return afterUrl; },
    setQuality, reset,
  };
}
