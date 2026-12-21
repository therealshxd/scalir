<script lang="ts">
  // A row's 48 x 36 thumbnail: the original when the browser can show it, otherwise (HEIC, TIFF)
  // the optimised output once it exists. Until then the slot stays at its final size, empty.
  import { extOf } from '../../core/rules';

  let { name, bytes, out, outType }: {
    name: string; bytes: Uint8Array; out?: Uint8Array; outType?: string;
  } = $props();

  const SHOWABLE: Record<string, string> = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
    avif: 'image/avif', gif: 'image/gif', bmp: 'image/bmp',
  };

  let source = $derived.by(() => {
    const t = SHOWABLE[extOf(name)];
    if (t) return { data: bytes, type: t };
    if (out && outType) return { data: out, type: outType };
    return null;
  });

  let url = $state('');
  $effect(() => {
    const s = source;
    if (!s) { url = ''; return; }
    const u = URL.createObjectURL(new Blob([s.data as BlobPart], { type: s.type }));
    url = u;
    return () => URL.revokeObjectURL(u);
  });
</script>

<span class="sc-thumb" class:sc-thumb--filled={!!url}>
  {#if url}<img src={url} alt="" decoding="async" loading="lazy" />{/if}
</span>

<style>
  .sc-thumb {
    display: block; flex: none; overflow: hidden;
    width: var(--sc-size-control-lg); height: var(--sc-size-control-sm);
    border-radius: var(--sc-ledger-thumb-radius);
    background: var(--sc-surface-sunken);
  }
  /* The one allowed pattern: a checkerboard behind transparent images. */
  .sc-thumb--filled {
    background: repeating-conic-gradient(var(--sc-media-checker-a) 0 25%, var(--sc-media-checker-b) 0 50%)
      0 0 / var(--sc-space-sm) var(--sc-space-sm);
  }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
