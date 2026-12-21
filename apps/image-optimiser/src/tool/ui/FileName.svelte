<script lang="ts">
  // A file name that is cut in the middle when it does not fit: the start gives way to an
  // ellipsis, the last few characters and the extension always stay ("scaled_product-cu…out.webp").
  // The whole name is in the text, so a screen reader and a copy get all of it, and in the title
  // for a pointer. The tail's real width is measured once (and again when the fonts arrive), and the
  // head takes whatever width is left, so nothing is cut sooner than it has to be.
  let { name }: { name: string } = $props();

  let parts = $derived.by(() => {
    const dot = name.lastIndexOf('.');
    const tail = dot > 0 ? name.length - dot + 4 : 0;
    if (tail === 0 || name.length <= 18 || name.length <= tail + 6) return { head: name, tail: '' };
    return { head: name.slice(0, name.length - tail), tail: name.slice(name.length - tail) };
  });

  let tailEl: HTMLElement | undefined = $state();
  let tailPx = $state(0);
  $effect(() => {
    const el = tailEl;
    void parts.tail;
    if (!el) { tailPx = 0; return; }
    tailPx = el.offsetWidth;
    let live = true;
    document.fonts?.ready.then(() => { if (live && el.isConnected) tailPx = el.offsetWidth; });
    return () => { live = false; };
  });
</script>

<span class="sc-fname" title={name}><span class="sc-fname-head" style:max-width={parts.tail ? `calc(100% - ${tailPx || parts.tail.length * 10}px)` : undefined}>{parts.head}</span>{#if parts.tail}<span class="sc-fname-tail" bind:this={tailEl}>{parts.tail}</span>{/if}</span>

<style>
  .sc-fname { display: block; min-width: 0; overflow: hidden; white-space: nowrap; }
  .sc-fname-head { display: inline-block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; vertical-align: bottom; }
  .sc-fname-tail { display: inline-block; vertical-align: bottom; }
</style>
