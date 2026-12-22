<script lang="ts">
  // The verification moment. The person never has to take our word for it: they watch the check
  // being done on the very file they will download, in plain places, with the numbers. Working is a
  // ledger and not a spinner; a pass says what was looked at and found; a fail says where each
  // word is still, and has no "download anyway": the actions are to remove those and check again,
  // go back to the marks, or turn every page into a picture, which is labelled for what it costs.
  // This component never says "clean" unless the check of the saved bytes passed.
  import { tick } from 'svelte';
  import type { ProtectSession, RedactState } from '../protectSession.svelte';
  import { areaSummary, buildReport, highlight, ledgerLines, mm, plural, reportName, wordLines, LEDGER_ROWS } from './model';
  import { saveBlob } from '../files';
  import Icon from '../ui/Icon.svelte';
  import Mark from './Mark.svelte';
  import { fmtBytes } from '../ui/format';

  interface Props { session: ProtectSession; redact: RedactState; fileName: string; pages: number }
  let { session, redact, fileName, pages }: Props = $props();

  const STEPS = [
    'Remove the marked words and areas',
    'Save a new copy',
    'Open the saved copy again, from scratch',
    'Search the saved copy for each word you marked',
    'Look in the places words hide',
    'Check the marked areas',
  ];
  let heading: HTMLElement | undefined = $state();
  let result = $derived(redact.result);
  let lines = $derived(result ? ledgerLines(result.verify) : []);
  let found = $derived(lines.reduce((n, l) => n + l.found, 0));
  let areas = $derived(areaSummary(result?.areas));
  let doneSteps = $derived(redact.steps.filter((s) => s === 'done').length);
  let leaks = $derived(result?.verify.leaks ?? []);
  let leakWords = $derived(result?.verify.words ?? []);
  let areaLeaks = $derived((Array.isArray(result?.areas) ? result!.areas! : []).filter((a) => !a.ok));
  let wordsOfMarks = $derived(result?.verify.words ?? []);

  $effect(() => {
    if ((redact.phase === 'passed' || redact.phase === 'failed' || redact.phase === 'applying') && heading) void tick().then(() => heading?.focus());
  });

  // Before and after, at the page with the most marks.
  let busiest = $derived.by(() => {
    const n = new Map<number, number>();
    for (const m of redact.marks) n.set(m.page, (n.get(m.page) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 0;
  });
  let before = $state<string | null>(null);
  let after = $state<string | null>(null);
  $effect(() => {
    before = after = null;
    const r = redact.result;
    if (redact.phase !== 'passed' || !r) return;
    let on = true;
    const pwd = session.passwordFor(redact.file);
    Promise.all([session.page(redact.file, busiest, 700), session.pictureOf(r.bytes, pwd, busiest, 700)]).then(([b, a]) => { if (on) { before = b; after = a; } });
    return () => { on = false; };
  });

  function saveReport() {
    if (!result) return;
    const text = buildReport({
      fileName, outName: result.name, bytes: result.bytes.length, sha256: result.sha256, checkedAt: result.checkedAt,
      verify: result.verify, areas: result.areas, method: result.method,
    });
    saveBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), reportName(result.name));
  }

  let fixing = $state(false);
  async function fix() { fixing = true; await session.fixAndCheck(); fixing = false; }
</script>

{#if redact.phase === 'applying'}
  <section class="sc-pp-body sc-vl" aria-labelledby="vl-h">
    <h2 class="sc-pp-title" id="vl-h" tabindex="-1" bind:this={heading}>Applying your redactions</h2>
    <p class="sc-pp-lead">Working on your device. Nothing is uploaded.</p>
    <div class="sc-pp-progress" aria-hidden="true" style="--sc-pp-progress: {Math.round((doneSteps / STEPS.length) * 100)}%"><i></i></div>
    <p class="sc-vh" role="status">Checking the saved copy. This takes a few seconds.</p>
    <ol class="sc-vl-steps" aria-hidden="true">
      {#each STEPS as s, i (s)}
        <li data-state={redact.steps[i] ?? 'waiting'}>
          <span class="sc-fig sc-muted">{i + 1}</span><span>{s}</span>
          <span class="sc-vl-state">{redact.steps[i] === 'done' ? 'Done' : redact.steps[i] === 'working' ? 'Working…' : 'Waiting'}</span>
        </li>
      {/each}
    </ol>
  </section>
{:else if redact.phase === 'passed' && result}
  <section class="sc-pp-body sc-vl" aria-labelledby="vl-h" role="status">
    <h2 class="sc-pp-title sc-vl-verdict" id="vl-h" tabindex="-1" bind:this={heading}><Mark kind="tick" />Checked: nothing left</h2>
    <p class="sc-pp-p">We opened the saved file again and searched it for {result.verify.words.length ? `every word you marked` : 'the places words hide'}.
      We looked in <span class="sc-fig">{LEDGER_ROWS.length}</span> places and found <span class="sc-fig">{found}</span> of <span class="sc-fig">{result.verify.words.length}</span> {result.verify.words.length === 1 ? 'word' : 'words'}
      and <span class="sc-fig">{areas.notBlack}</span> of <span class="sc-fig">{areas.count}</span> {areas.count === 1 ? 'area' : 'areas'}.</p>
    <div class="sc-pp-ledger" role="table" aria-label="What the check looked at">
      <div class="sc-pp-lrow sc-pp-lrow--head" role="row"><span role="columnheader">Place</span><span role="columnheader" class="sc-pp-num">Looked for</span><span role="columnheader" class="sc-pp-num">Found</span></div>
      {#each lines as l (l.id)}
        <div class="sc-pp-lrow" role="row">
          <span role="cell">{l.label}</span>
          <span role="cell" class="sc-pp-num sc-fig">{plural(l.looked, 'word')}</span>
          <span role="cell" class="sc-pp-num sc-fig sc-ok">{l.found}</span>
        </div>
      {/each}
      <div class="sc-pp-lrow" role="row">
        <span role="cell">Marked areas (text and picture)</span>
        <span role="cell" class="sc-pp-num sc-fig">{plural(areas.count, 'area')}</span>
        <span role="cell" class="sc-pp-num sc-fig sc-ok">{areas.notBlack} not solid black</span>
      </div>
      <div class="sc-pp-lrow sc-pp-lrow--total" role="row">
        <span role="cell">Total</span>
        <span role="cell" class="sc-pp-num sc-fig">{plural(result.verify.words.length, 'word')}, {plural(areas.count, 'area')}</span>
        <span role="cell" class="sc-pp-num sc-fig sc-ok">{found + areas.notBlack}</span>
      </div>
    </div>
    <p class="sc-small sc-muted">
      Saved file: <span class="sc-fig">{fmtBytes(result.bytes.length)}</span>, {plural(pages, 'page')}.
      {#if result.method === 'pictures'}Every page is a picture, so its text can&rsquo;t be selected or searched.{/if}
    </p>
    <div class="sc-pp-row">
      <button type="button" class="sc-quiet" onclick={saveReport}><Icon name="file-text" />Save this check as a text file</button>
    </div>
    {#if result.verify.words.length}
      <details class="sc-pp-disclosure">
        <summary>Show every word we searched for</summary>
        <div class="sc-pp-ledger sc-vl-words" style="--cols: {LEDGER_ROWS.length}">
          {#each wordLines(result.verify) as w (w.word)}
            <div class="sc-pp-lrow"><span>{w.word}</span><span class="sc-pp-num sc-fig sc-ok">{w.counts.join(', ')}</span></div>
          {/each}
        </div>
        <p class="sc-small sc-muted">Counts are in the order of the places above.</p>
      </details>
    {/if}
    <div class="sc-pp-note">
      <div>
        <p><strong>What this check can&rsquo;t see</strong></p>
        <ul class="sc-vl-cant">
          <li>Words inside pictures that you didn&rsquo;t mark. Check the pages below.</li>
          <li>Spellings you didn&rsquo;t search for, such as &ldquo;J. Smith&rdquo;.</li>
          <li>Other copies of the file, such as the original and anything you&rsquo;ve already emailed.</li>
          {#if result.verify.uninspectedAttachments}<li>{plural(result.verify.uninspectedAttachments, 'attachment')} that {result.verify.uninspectedAttachments === 1 ? 'is' : 'are'} packed (a zip, say). Remove {result.verify.uninspectedAttachments === 1 ? 'it' : 'them'} in Hidden details.</li>{/if}
        </ul>
      </div>
    </div>
    <h3 class="sc-vl-sub">Before and after, page {busiest + 1}</h3>
    <div class="sc-vl-pages">
      <figure>{#if before}<img src={before} alt="Page {busiest + 1} before, with the marks" />{:else}<div class="sc-vl-blank">Drawing page…</div>{/if}<figcaption class="sc-small sc-muted">Before</figcaption></figure>
      <figure>{#if after}<img src={after} alt="Page {busiest + 1} after, with black blocks" />{:else}<div class="sc-vl-blank">Drawing page…</div>{/if}<figcaption class="sc-small sc-muted">After</figcaption></figure>
    </div>
  </section>
{:else if redact.phase === 'failed' && result}
  <section class="sc-pp-body sc-vl" aria-labelledby="vl-h" role="alert">
    <h2 class="sc-pp-title sc-vl-verdict" id="vl-h" tabindex="-1" bind:this={heading}><Mark kind="cross" />Not clean yet</h2>
    {#if leaks.length}
      <p class="sc-pp-p"><strong>{leakWords.filter((w) => leaks.some((l) => l.word === w)).map((w) => `\u201C${w}\u201D`).join(', ')}</strong> {leaks.length === 1 ? 'is' : 'are'} still in this file, in <span class="sc-fig">{leaks.length}</span> {leaks.length === 1 ? 'place' : 'places'}.</p>
    {/if}
    {#if areaLeaks.length}
      <p class="sc-pp-p"><span class="sc-fig">{areaLeaks.length}</span> marked {areaLeaks.length === 1 ? 'area is' : 'areas are'} not solid black, or still {areaLeaks.length === 1 ? 'has' : 'have'} text under {areaLeaks.length === 1 ? 'it' : 'them'}.</p>
    {/if}
    {#if result.verify.unreadable}
      <p class="sc-pp-p">We couldn&rsquo;t open the saved copy to check it.</p>
    {/if}
    <p class="sc-pp-p">Nothing has been downloaded. Your original isn&rsquo;t changed.</p>
    {#if leaks.length}
      <div class="sc-pp-ledger sc-vl-leaks" role="table" aria-label="Where the words are still">
        <div class="sc-pp-lrow sc-pp-lrow--head" role="row"><span role="columnheader">Where</span><span role="columnheader">What it contains</span></div>
        {#each leaks as l, i (i)}
          <div class="sc-pp-lrow" role="row">
            <span role="cell">{l.where}{l.page !== undefined && !/page/i.test(l.where) ? `, page ${l.page + 1}` : ''}</span>
            <span role="cell">{#each highlight(l.found, wordsOfMarks) as part, k (k)}{#if part.hit}<strong class="sc-pp-hit">{part.text}</strong>{:else}{part.text}{/if}{/each}</span>
          </div>
        {/each}
      </div>
    {/if}
    {#each areaLeaks as a, i (i)}
      <p class="sc-small">Page {a.page + 1}, area {mm(a.rect[2] - a.rect[0])} &times; {mm(a.rect[3] - a.rect[1])} mm: {a.textChars ? `${plural(a.textChars, 'letter')} of text left` : 'not solid black'}.</p>
    {/each}
    <div class="sc-pp-row">
      <button type="button" class="sc-btn sc-btn--primary" disabled={fixing} onclick={fix}>{fixing ? 'Checking again…' : 'Remove these and check again'}</button>
      <button type="button" class="sc-btn sc-btn--secondary" onclick={() => session.backToMarks()}>Back to marks</button>
    </div>
    <details class="sc-pp-disclosure">
      <summary>Turn every page into a picture instead</summary>
      <p class="sc-pp-p">Every page becomes a picture, so no text remains at all. The file will be larger and its text can&rsquo;t be selected or searched. Pages are drawn at 150 pixels per inch.</p>
      <div class="sc-pp-row"><button type="button" class="sc-btn sc-btn--secondary" onclick={() => session.toPictures()}>Turn every page into a picture</button></div>
    </details>
  </section>
{:else if redact.phase === 'checkError'}
  <section class="sc-pp-body" aria-labelledby="vl-h" role="alert">
    <h2 class="sc-pp-title sc-vl-verdict" id="vl-h" tabindex="-1" bind:this={heading}><Mark kind="cross" />We couldn&rsquo;t finish checking</h2>
    <p class="sc-pp-p">{redact.message} Your original isn&rsquo;t changed.</p>
    <div class="sc-pp-row">
      <button type="button" class="sc-btn sc-btn--primary" onclick={() => session.retryCheck()}>Try again</button>
      <button type="button" class="sc-btn sc-btn--secondary" onclick={() => session.backToMarks()}>Back to marks</button>
    </div>
  </section>
{/if}

<style>
  .sc-vl-verdict { font-size: var(--sc-font-size-heading); }
  .sc-vl-steps { list-style: none; margin: 0; padding: 0; display: grid; max-width: 40rem; }
  .sc-vl-steps li { display: grid; grid-template-columns: 2ch minmax(0, 1fr) auto; gap: var(--sc-space-sm); padding-block: var(--sc-space-xs); border-block-start: var(--sc-size-hairline) solid var(--sc-ledger-rule); }
  .sc-vl-steps li[data-state='done'] .sc-vl-state { color: var(--sc-text-ok); }
  .sc-vl-steps li[data-state='waiting'] { color: var(--sc-text-muted); }
  .sc-vl-state { text-align: end; font-variant-numeric: tabular-nums; }
  .sc-vl-cant { margin: var(--sc-space-2xs) 0 0; padding-inline-start: var(--sc-space-lg); display: grid; gap: var(--sc-space-3xs); }
  .sc-vl-sub { font-size: var(--sc-font-size-lead); font-weight: var(--sc-font-weight-bold); }
  .sc-vl-pages { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sc-space-md); max-width: 56rem; }
  .sc-vl-pages figure { margin: 0; display: grid; gap: var(--sc-space-2xs); }
  .sc-vl-pages img, .sc-vl-blank { display: block; width: 100%; height: auto; border-radius: var(--sc-radius-sm); background: #fff; box-shadow: 0 0 0 var(--sc-size-hairline) var(--sc-border-subtle); }
  .sc-vl-blank { display: grid; place-items: center; aspect-ratio: 210 / 297; background: var(--sc-surface-sunken); color: var(--sc-text-muted); }
  .sc-vl-leaks { grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); }
  .sc-vl-leaks > .sc-pp-lrow { grid-template-columns: subgrid; grid-column: 1 / -1; }
  .sc-vl-words { grid-template-columns: minmax(0, 1fr) auto; }
  @media (max-width: 719px) { .sc-vl-pages { grid-template-columns: 1fr; } }
</style>
