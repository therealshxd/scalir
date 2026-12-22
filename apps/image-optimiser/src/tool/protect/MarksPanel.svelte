<script lang="ts">
  // The marks panel: Find words, every mark by page, and the one primary of the Redact job (it is
  // here, not in the top bar, so there is one primary and no disabled twin). The primary has three
  // labels as the work goes on: Review and apply, Apply and check, Download redacted PDF. Applying
  // needs the second press, in this panel and never in a modal, after a plain statement of what
  // will happen.
  import { tick } from 'svelte';
  import type { ProtectSession, RedactState } from '../protectSession.svelte';
  import { areasOf, markFromFound, mm, plural, ptFromMm, summarise, wordsOf, type UiMark } from './model';
  import Icon from '../ui/Icon.svelte';

  interface Props {
    session: ProtectSession;
    redact: RedactState;
    onGoTo: (m: UiMark) => void;
    onDownload: () => void;
  }
  let { session, redact, onGoTo, onDownload }: Props = $props();

  const uid = $props.id();
  let heading: HTMLElement | undefined = $state();
  let findInput: HTMLTextAreaElement | undefined = $state();
  let confirmAll = $state(false);
  let announce = $state('');

  let marks = $derived(redact.marks);
  let pages = $derived([...new Set(marks.map((m) => m.page))].sort((a, b) => a - b));
  let nWords = $derived(marks.filter((m) => m.kind === 'word').length);
  let figure = $derived(marks.length ? `${plural(marks.length, 'mark')} on ${plural(pages.length, 'page')}` : 'No marks yet');
  let f = $derived(redact.find);
  let ticked = $derived(redact.ticked.length);
  let foundPages = $derived(new Set(redact.proposed.map((m) => m.page)).size);

  $effect(() => { if (redact.tool === 'find') findInput?.focus(); });
  $effect(() => { if (!marks.length) confirmAll = false; });

  const idx = (m: UiMark) => marks.indexOf(m) + 1;
  const describe = (m: UiMark) => {
    if (m.kind === 'word') return `\u201C${m.text ?? m.word}\u201D`;
    const r = m.rects[0];
    return `Area ${mm(r[2] - r[0])} \u00D7 ${mm(r[3] - r[1])} mm`;
  };
  const nameOf = (m: UiMark) => `${idx(m)}, ${m.kind === 'word' ? `the words \u2018${m.text ?? m.word}\u2019` : 'area'} on page ${m.page + 1}`;

  async function find(e?: SubmitEvent) {
    e?.preventDefault();
    await session.find();
    const r = session.redact?.find;
    announce = r?.status === 'done' ? `${session.redact!.proposed.length} found on ${plural(new Set(session.redact!.proposed.map((m) => m.page)).size, 'page')}.` : '';
  }
  function onFindKey(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void find(); }
  }

  // The position fields of an area, in millimetres from the page's left and bottom.
  function setField(m: UiMark, which: 'left' | 'bottom' | 'width' | 'height', v: string) {
    const n = parseFloat(v);
    if (!Number.isFinite(n) || n < 0) return;
    const [l, b, r, t] = m.rects[0];
    const pt = ptFromMm(n);
    const next: [number, number, number, number] =
      which === 'left' ? [pt, b, pt + (r - l), t]
      : which === 'bottom' ? [l, pt, r, pt + (t - b)]
      : which === 'width' ? [l, b, l + Math.max(2, pt), t]
      : [l, b, r, b + Math.max(2, pt)];
    session.setMarkRects(m.id, [next]);
    session.commitMark();
  }
  const fieldValue = (m: UiMark, which: 'left' | 'bottom' | 'width' | 'height') => {
    const [l, b, r, t] = m.rects[0];
    return mm(which === 'left' ? l : which === 'bottom' ? b : which === 'width' ? r - l : t - b);
  };

  async function review() {
    session.review();
    await tick();
    heading?.focus();
  }
  async function apply() { await session.apply(false); }
  async function back() { session.backToMarks(); await tick(); heading?.focus(); }

  function removeAll() { session.removeAllMarks(); confirmAll = false; announce = 'All marks removed.'; }
</script>

<section class="sc-pane sc-pp-marks" aria-labelledby="{uid}-h">
  <div class="sc-pane-head">
    <h2 id="{uid}-h" tabindex="-1" bind:this={heading} class="sc-mp-h">Marks</h2>
    <span class="sc-fig sc-small sc-muted" aria-live="polite">{figure}</span>
  </div>
  <div class="sc-pane-body sc-mp-body">
    {#if redact.phase === 'confirm'}
      <div class="sc-mp-confirm">
        <h3 class="sc-mp-sub">Check before you apply</h3>
        <p>You marked <span class="sc-fig">{summarise(marks)}</span>.</p>
        <p>Applying removes {marks.length === 1 ? 'it' : 'them'} from a <strong>new copy</strong>. Your original file isn&rsquo;t changed.</p>
        <p>This can&rsquo;t be undone on the copy. If a mark is wrong, go back now.</p>
        <div class="sc-pp-row">
          <button type="button" class="sc-btn sc-btn--primary" onclick={apply}>Apply and check</button>
          <button type="button" class="sc-btn sc-btn--secondary" onclick={back}>Back to marks</button>
        </div>
      </div>
    {:else if redact.phase === 'applying'}
      <p class="sc-mp-wait" role="status">Checking the saved copy. This takes a few seconds.</p>
    {:else if redact.phase === 'passed' && redact.result}
      <div class="sc-mp-confirm">
        <h3 class="sc-mp-sub">Checked</h3>
        <p>The check ran on the file below, byte for byte.</p>
        <div class="sc-pp-row">
          <button type="button" class="sc-btn sc-btn--primary" onclick={onDownload}><Icon name="down" />Download redacted PDF<span class="sc-vh">{' '}{redact.result.name}</span></button>
        </div>
        <button type="button" class="sc-quiet" onclick={back}>Back to marks</button>
      </div>
    {:else if redact.phase === 'failed' || redact.phase === 'checkError' || redact.phase === 'error' || redact.phase === 'signed' || redact.phase === 'cannot'}
      <p class="sc-small sc-muted">Choose what to do in the middle of the page.</p>
      <button type="button" class="sc-quiet" onclick={back}>Back to marks</button>
    {:else}
      <!-- Find words -->
      <details class="sc-pp-disclosure sc-mp-sec" open>
        <summary>Find words</summary>
        <form class="sc-mp-find" onsubmit={find}>
          <label class="sc-pp-label" for="{uid}-w">Words to find</label>
          <textarea id="{uid}-w" class="sc-pp-input sc-mp-text" rows="2" bind:this={findInput} bind:value={redact.find.text} onkeydown={onFindKey} aria-describedby="{uid}-wh" spellcheck="false"></textarea>
          <p class="sc-small sc-muted" id="{uid}-wh">Separate several with a comma or a new line. Capitals don&rsquo;t matter unless you tick Match case.</p>
          <label class="sc-pp-check"><input type="checkbox" bind:checked={redact.find.matchCase} /><span>Match case</span></label>
          <label class="sc-pp-check"><input type="checkbox" bind:checked={redact.find.wholeWords} /><span>Whole words only</span></label>
          <div class="sc-pp-row"><button type="submit" class="sc-btn sc-btn--secondary sc-btn--sm" disabled={f.status === 'working'}><Icon name="search" />{f.status === 'working' ? 'Finding…' : 'Find'}</button></div>
        </form>
        <div role="status" class="sc-mp-found">
          {#if f.status === 'error'}<p class="sc-pp-error">{f.message}</p>
          {:else if f.status === 'done' && f.found === 0}
            <p>No matches for {f.searched.map((w) => `\u2018${w}\u2019`).join(', ')}. Check the spelling. Words in pictures of text can&rsquo;t be found, so mark those by hand.</p>
          {:else if f.status === 'done' && redact.proposed.length === 0}
            <p>All <span class="sc-fig">{f.found}</span> are marked.</p>
          {:else if f.status === 'done'}
            <p><span class="sc-fig">{redact.proposed.length}</span> found on <span class="sc-fig">{foundPages}</span> {foundPages === 1 ? 'page' : 'pages'}.</p>
          {/if}
        </div>
        {#if f.status === 'done' && f.pagesWithoutText.length}
          <p class="sc-small sc-muted">{plural(f.pagesWithoutText.length, 'page')} {f.pagesWithoutText.length === 1 ? 'has' : 'have'} no selectable text, so words on {f.pagesWithoutText.length === 1 ? 'it' : 'them'} can&rsquo;t be found. Mark those areas by hand.</p>
        {/if}
        {#if redact.proposed.length}
          <div class="sc-pp-row">
            <button type="button" class="sc-btn sc-btn--primary sc-btn--sm" onclick={() => session.markProposed(false)}>Mark all {redact.proposed.length}</button>
            <button type="button" class="sc-btn sc-btn--secondary sc-btn--sm" disabled={!ticked} onclick={() => session.markProposed(true)}>Mark the {ticked} ticked</button>
          </div>
          <ul class="sc-mp-list" aria-label="Matches found">
            {#each redact.proposed as m (m.id)}
              <li class="sc-mp-match">
                <label class="sc-pp-check">
                  <input type="checkbox" checked={redact.ticked.includes(m.id)} onchange={(e) => session.tickProposed(m.id, e.currentTarget.checked)} />
                  <span class="sc-small">&hellip;{m.before.slice(-24)}<strong class="sc-pp-hit">{m.match}</strong>{m.after.slice(0, 24)}&hellip;<span class="sc-vh">, page {m.page + 1}</span></span>
                </label>
                <button type="button" class="sc-quiet sc-small" onclick={() => onGoTo(markFromFound(m))}>Go to<span class="sc-vh">{' '}page {m.page + 1}</span></button>
              </li>
            {/each}
          </ul>
        {/if}
      </details>

      <!-- The marks -->
      <details class="sc-pp-disclosure sc-mp-sec" open>
        <summary>Marks</summary>
        {#if !marks.length}
          <p class="sc-mp-empty">No marks yet. Draw an area on the page, or find words.</p>
          <div class="sc-pp-row">
            <button type="button" class="sc-btn sc-btn--secondary sc-btn--sm" onclick={() => session.setTool('area')}><Icon name="marker" />Mark an area</button>
            <button type="button" class="sc-btn sc-btn--secondary sc-btn--sm" onclick={() => session.setTool('find')}><Icon name="search" />Find words</button>
          </div>
        {:else}
          <div class="sc-pp-row sc-mp-bulk">
            {#if confirmAll}
              <span>Remove all {marks.length} marks?</span>
              <button type="button" class="sc-quiet" onclick={removeAll}>Remove</button>
              <button type="button" class="sc-quiet" onclick={() => (confirmAll = false)}>Keep</button>
            {:else}
              <button type="button" class="sc-quiet" onclick={() => (confirmAll = true)}>Remove all</button>
            {/if}
          </div>
          {#each pages as p (p)}
            {@const here = marks.filter((m) => m.page === p)}
            <details class="sc-pp-disclosure sc-mp-page" open={p === redact.page}>
              <summary>Page {p + 1}{' '}<span class="sc-fig sc-muted">({here.length})</span></summary>
              <ul class="sc-mp-list" aria-label="Marks on page {p + 1}">
                {#each here as m (m.id)}
                  <li class="sc-mp-mark">
                    <div class="sc-mp-markrow">
                      <button type="button" class="sc-quiet sc-mp-name" onclick={() => onGoTo(m)}><span class="sc-fig sc-muted">{idx(m)}</span> {describe(m)}<span class="sc-vh">{', go to mark '}{nameOf(m)}</span></button>
                      <button type="button" class="sc-pp-icon-btn" onclick={() => session.removeMark(m.id)} aria-label="Remove mark {nameOf(m)}"><Icon name="close" /></button>
                    </div>
                    {#if m.kind === 'area'}
                      <details class="sc-pp-disclosure sc-mp-pos">
                        <summary class="sc-small">Edit position</summary>
                        <div class="sc-mp-fields">
                          {#each [['left', 'Left'], ['bottom', 'Bottom'], ['width', 'Width'], ['height', 'Height']] as [k, l] (k)}
                            <label class="sc-small">{l} (mm)
                              <input class="sc-pp-input" type="number" min="0" step="1" value={fieldValue(m, k as 'left')} onchange={(e) => setField(m, k as 'left', e.currentTarget.value)} />
                            </label>
                          {/each}
                        </div>
                      </details>
                    {/if}
                  </li>
                {/each}
              </ul>
            </details>
          {/each}
        {/if}
      </details>

      {#if marks.length}
        <p class="sc-mp-summary">This will remove <span class="sc-fig">{summarise(marks)}</span>.</p>
        <div class="sc-pp-row sc-mp-primary">
          <button type="button" class="sc-btn sc-btn--primary" onclick={review}>Review and apply</button>
        </div>
        <!-- Phone: the primary stays in reach in a fixed bar; its left text goes to this panel's heading. -->
        <div class="sc-mp-fixed">
          <button type="button" class="sc-quiet" onclick={() => heading?.scrollIntoView({ block: 'start' })}>{plural(marks.length, 'mark')}</button>
          <button type="button" class="sc-btn sc-btn--primary" onclick={review}>Review and apply</button>
        </div>
        {#if wordsOf(marks).length === 0 && areasOf(marks).length}
          <p class="sc-small sc-muted">Areas are removed from the page, text and picture. No words were named, so the check reads the areas only.</p>
        {/if}
      {/if}
    {/if}
    <p class="sc-vh" role="status">{announce}</p>
  </div>
</section>

<style>
  .sc-mp-h:focus { outline: none; }
  .sc-mp-h:focus-visible { outline: var(--sc-focus-width) solid var(--sc-focus-ring); outline-offset: var(--sc-focus-offset); }
  .sc-mp-body { display: grid; gap: var(--sc-space-sm); align-content: start; padding: var(--sc-space-sm) var(--sc-space-md) var(--sc-space-lg); }
  .sc-mp-sec { border-block-end: var(--sc-size-hairline) solid var(--sc-ledger-rule); padding-block-end: var(--sc-space-sm); }
  .sc-mp-sec > summary { font-family: var(--sc-font-family-display); font-weight: var(--sc-font-weight-bold); }
  .sc-mp-find { display: grid; gap: var(--sc-space-2xs); }
  .sc-mp-text { min-height: calc(var(--sc-size-control-md) * 1.6); padding-block: var(--sc-space-xs); resize: vertical; }
  .sc-mp-found:empty { display: none; }
  .sc-mp-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sc-space-3xs); }
  .sc-mp-match { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--sc-space-xs); border-block-start: var(--sc-size-hairline) solid var(--sc-ledger-rule); }
  .sc-mp-markrow { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--sc-space-xs); }
  .sc-mp-mark { border-block-start: var(--sc-size-hairline) solid var(--sc-ledger-rule); }
  .sc-mp-name { justify-content: flex-start; text-align: start; overflow-wrap: anywhere; }
  .sc-mp-fields { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sc-space-xs); padding-block-end: var(--sc-space-xs); }
  .sc-mp-fields label { display: grid; gap: var(--sc-space-3xs); }
  .sc-mp-empty { color: var(--sc-text-muted); text-wrap: pretty; }
  .sc-mp-bulk { justify-content: flex-end; }
  .sc-mp-summary { text-wrap: pretty; }
  .sc-mp-sub { font-family: var(--sc-font-family-display); font-size: var(--sc-font-size-lead); font-weight: var(--sc-font-weight-bold); }
  .sc-mp-confirm { display: grid; gap: var(--sc-space-sm); }
  .sc-mp-wait { color: var(--sc-text-muted); }
  .sc-mp-fixed { display: none; }
  @media (max-width: 719px) {
    .sc-mp-primary { display: none; }
    .sc-mp-fixed {
      display: flex; align-items: center; justify-content: space-between; gap: var(--sc-space-sm);
      position: fixed; inset: auto 0 0 0; z-index: 2; padding: var(--sc-space-xs) var(--sc-space-md);
      background: var(--sc-pane-bg); border-block-start: var(--sc-size-hairline) solid var(--sc-pane-border);
    }
    .sc-mp-body { padding-block-end: calc(var(--sc-size-control-lg) + var(--sc-space-xl)); }
  }
</style>
