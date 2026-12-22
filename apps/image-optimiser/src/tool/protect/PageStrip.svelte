<script lang="ts">
  // Redaction works on one file, so the queue pane is replaced by a strip of its pages: the file
  // name as the title with a quiet "Change file", one thumbnail per page (drawn as it scrolls into
  // view, one at a time behind anything the person asked for), and under a page that has marks the
  // number of them. Thumbnails are the shared PageCard's job later; this is the simple version.
  import type { ProtectSession, RedactState } from '../protectSession.svelte';
  import { plural } from './model';
  import FileName from '../ui/FileName.svelte';

  interface Props {
    session: ProtectSession;
    redact: RedactState;
    others: number;
    onChange: () => void;
  }
  let { session, redact, others, onChange }: Props = $props();

  const uid = $props.id();
  let file = $derived(session.files[redact.file]);
  let urls = $state<Record<number, string | null>>({});

  $effect(() => { void redact.file; urls = {}; });

  function visible(node: HTMLElement, page: number) {
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting) || page in urls) return;
      io.disconnect();
      urls[page] = null;
      session.page(redact.file, page, 220, 'later').then((u) => { urls[page] = u; });
    }, { rootMargin: '300px' });
    io.observe(node);
    return { destroy: () => io.disconnect() };
  }
  const count = (p: number) => redact.marks.filter((m) => m.page === p).length;
</script>

<section class="sc-pane sc-pane--queue sc-ps" aria-labelledby="{uid}-h">
  <div class="sc-pane-head sc-ps-head">
    <h2 id="{uid}-h" class="sc-ps-name"><FileName name={file?.name ?? ''} /></h2>
    <button type="button" class="sc-quiet sc-small" onclick={onChange}>Change file</button>
  </div>
  <div class="sc-pane-body sc-ps-body">
    {#if others > 0}<p class="sc-small sc-muted sc-ps-more">{plural(others, 'more PDF')} in the queue</p>{/if}
    <ul class="sc-ps-list" aria-label="Pages">
      {#each redact.sizes as s, p (p)}
        <li>
          <button type="button" class="sc-ps-page" aria-current={p === redact.page ? 'true' : undefined} onclick={() => session.setPage(p)} use:visible={p}>
            <span class="sc-ps-thumb" style:aspect-ratio="{s.width || 595} / {s.height || 842}">
              {#if urls[p]}<img src={urls[p]} alt="" />{/if}
            </span>
            <span class="sc-small sc-fig">Page {p + 1}{#if count(p)}<span class="sc-ps-badge">{count(p)} {count(p) === 1 ? 'mark' : 'marks'}</span>{/if}</span>
          </button>
        </li>
      {/each}
    </ul>
  </div>
</section>

<style>
  .sc-ps-head { flex-direction: column; align-items: flex-start; justify-content: center; gap: 0; padding-block: var(--sc-space-xs); }
  .sc-ps-name { max-width: 100%; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sc-ps-body { padding: var(--sc-space-sm); }
  .sc-ps-more { margin-block-end: var(--sc-space-xs); }
  .sc-ps-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sc-space-xs); }
  .sc-ps-list > li { content-visibility: auto; contain-intrinsic-size: auto 11rem; }
  .sc-ps-page {
    display: grid; gap: var(--sc-space-3xs); justify-items: center; width: 100%; padding: var(--sc-space-2xs);
    border: var(--sc-size-hairline) solid transparent; border-radius: var(--sc-radius-md); background: var(--sc-surface-clear); color: var(--sc-text-primary);
  }
  .sc-ps-page:hover { background: var(--sc-queue-item-bg-hover); }
  .sc-ps-page[aria-current='true'] { background: var(--sc-queue-item-bg-selected); border-color: var(--sc-queue-item-border-selected); }
  .sc-ps-thumb { display: block; width: 100%; background: #fff; border-radius: var(--sc-ledger-thumb-radius); box-shadow: 0 0 0 var(--sc-size-hairline) var(--sc-border-subtle); overflow: hidden; }
  .sc-ps-thumb img { display: block; width: 100%; height: 100%; object-fit: contain; }
  .sc-ps-badge { margin-inline-start: var(--sc-space-xs); color: var(--sc-text-warn); }
  @media (max-width: 719px) {
    .sc-ps-list { display: flex; overflow-x: auto; gap: var(--sc-space-xs); }
    .sc-ps-list > li { flex: none; width: 5.5rem; }
  }
</style>
