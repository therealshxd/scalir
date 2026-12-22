<script lang="ts">
  // What Download will make, as a settings group under the toolbar: closed it is one sentence
  // ("One PDF, 42 pages, merged.pdf"). Open it holds the file name, which pages to save, the parts
  // when saving several PDFs, and the picture settings when saving images. The picture settings are
  // the Images tab's own, not a copy.
  import type { PagesSession } from '../pagesSession.svelte';
  import type { UiOpts } from '../../lib/persist';
  import type { GoalId } from '../../core/goals';
  import type { OutputFormat } from '../../core/types';
  import SettingsGroup from '../full/SettingsGroup.svelte';
  import GoalPicker from '../ui/GoalPicker.svelte';
  import FormatPicker from '../ui/FormatPicker.svelte';
  import { pagesWord } from '../pagesModel';

  interface Props {
    pages: PagesSession;
    opts: UiOpts;
    onGoal: (g: GoalId) => void;
    onFormat: (f: OutputFormat) => void;
    open?: boolean;
    heading?: HTMLElement;
  }
  let { pages, opts, onGoal, onFormat, open = $bindable(false), heading = $bindable() }: Props = $props();

  const uid = $props.id();
  let n = $derived(pages.items.length);
  let count = $derived(pages.selected.size);

  let every = $state('10');
  let after = $state('');
  let afterError = $state('');
  function setAfter(e: SubmitEvent) {
    e.preventDefault();
    const nums = after.split(/[,;\s]+/).filter(Boolean).map(Number);
    if (!nums.length || nums.some((v) => !Number.isInteger(v) || v < 1 || v >= n)) {
      afterError = `Type page numbers like 12, 30. This document has ${n} pages, and a cut can come after pages 1 to ${Math.max(1, n - 1)}.`;
      return;
    }
    afterError = '';
    pages.cuts({ after: nums });
  }
  let sizeNote = $derived(opts.maxDim >= 100_000 ? 'Pages are drawn at 200 pixels per inch.' : `Pages are drawn up to ${opts.maxDim} pixels on the longest side, from your goal.`);
</script>

<div class="sc-pdet">
  <SettingsGroup title="Result" summary={pages.summary} bind:open>
    <div class="sc-pdet-body" bind:this={heading} tabindex="-1">
      {#if pages.saveAs !== 'images'}
        <div class="sc-pfield">
          <label for="{uid}-name">File name</label>
          <div class="sc-pname">
            <input id="{uid}-name" type="text" autocomplete="off" spellcheck="false" value={pages.nameText} oninput={(e) => pages.setName(e.currentTarget.value)} />
            <span class="sc-muted" aria-hidden="true">.pdf</span>
          </div>
        </div>
      {:else}
        <div class="sc-pfield">
          <label for="{uid}-name">Name for the pictures</label>
          <div class="sc-pname">
            <input id="{uid}-name" type="text" autocomplete="off" spellcheck="false" value={pages.nameText} oninput={(e) => pages.setName(e.currentTarget.value)} />
            <span class="sc-muted" aria-hidden="true">-page-001.jpg</span>
          </div>
        </div>
      {/if}

      <div class="sc-pfield">
        <span class="sc-plabel" id="{uid}-scope">Pages to save</span>
        <div class="sc-seg" role="group" aria-labelledby="{uid}-scope">
          <button type="button" aria-pressed={pages.scope === 'all' || !count} onclick={() => pages.setScope('all')}>All {pagesWord(n)}</button>
          <button type="button" aria-pressed={pages.scope === 'selected' && count > 0} disabled={!count} onclick={() => pages.setScope('selected')}>Only the {count} selected</button>
        </div>
      </div>

      {#if pages.saveAs === 'several'}
        <div class="sc-pfield">
          <span class="sc-plabel">Parts</span>
          <ol class="sc-ledger" aria-label="Parts">
            {#each pages.parts as p, i (p.first)}
              <li>Part {i + 1}, {p.first === p.last ? `page ${p.first}` : `pages ${p.first} to ${p.last}`}, {pagesWord(p.items.length)}</li>
            {/each}
          </ol>
          <div class="sc-pcuts">
            <form onsubmit={(e) => { e.preventDefault(); pages.cuts({ every: Number(every) || 1 }); }}>
              <label for="{uid}-every">Every</label>
              <input id="{uid}-every" class="sc-pnum" type="number" min="1" bind:value={every} />
              <span>pages</span>
              <button type="submit" class="sc-btn sc-btn--secondary sc-btn--sm">Set</button>
            </form>
            <button type="button" class="sc-btn sc-btn--secondary sc-btn--sm" disabled={pages.fileCount < 2} onclick={() => pages.cuts({ perFile: true })}>One PDF for each file you added</button>
            <button type="button" class="sc-btn sc-btn--secondary sc-btn--sm" onclick={() => pages.cuts({ every: 1 })}>One page each</button>
            <form onsubmit={setAfter}>
              <label for="{uid}-after">After pages</label>
              <input id="{uid}-after" class="sc-pnum sc-pnum--wide" type="text" placeholder="12, 30" bind:value={after} aria-invalid={!!afterError} aria-describedby={afterError ? `${uid}-aerr` : undefined} />
              <button type="submit" class="sc-btn sc-btn--secondary sc-btn--sm">Set</button>
            </form>
            <button type="button" class="sc-quiet" disabled={pages.parts.length < 2} onclick={() => pages.cuts({ none: true })}>Remove every cut</button>
          </div>
          {#if afterError}<p class="sc-small sc-perr" id="{uid}-aerr">{afterError}</p>{/if}
          <p class="sc-small sc-muted">You can also pick a page and choose Split before here in More.</p>
        </div>
      {/if}

      {#if pages.saveAs === 'images'}
        <div class="sc-pfield">
          <GoalPicker {opts} onPick={onGoal} compact />
          <FormatPicker value={opts.outputFormat} onPick={onFormat} label="Picture format" />
          <p class="sc-small sc-muted">These are the same settings as the Images tab. {sizeNote} {opts.outputFormat === 'auto' || opts.outputFormat === 'avif' ? 'Pages are saved as JPG for Auto and AVIF.' : ''}</p>
        </div>
      {/if}

      {#if pages.saveAs !== 'images'}
        <div class="sc-small sc-muted sc-pkeeps">
          <p>Each page keeps its own size, and its text, fonts and pictures are copied as they are, not redrawn. Links, comments, bookmarks and form fields come along for the pages they belong to. A link or bookmark that points at a page you left out is removed.</p>
          <p>Not carried over: the tags that give screen readers the reading order, custom page numbers (such as i, ii, iii), attached files, scripts, layers, named destinations and, when files are merged, their titles and authors. A digital signature cannot survive any change. After you save, the list below says what applied to your files.</p>
        </div>
      {/if}
      {#if pages.last && (pages.last.kept.length || pages.last.lost.length)}
        <div class="sc-plast" aria-live="polite">
          <p class="sc-plabel">About {pages.last.name}</p>
          {#if pages.last.kept.length}<ul>{#each pages.last.kept as k (k)}<li>{k}</li>{/each}</ul>{/if}
          {#if pages.last.lost.length}<p class="sc-plabel">Not kept</p><ul>{#each pages.last.lost as k (k)}<li>{k}</li>{/each}</ul>{/if}
        </div>
      {/if}
    </div>
  </SettingsGroup>
</div>

<style>
  .sc-pdet { border-block-start: 0; }
  .sc-pdet-body { display: grid; gap: var(--sc-space-md); padding-block: var(--sc-space-xs) var(--sc-space-md); outline: none; }
  .sc-pfield { display: grid; gap: var(--sc-space-2xs); justify-items: start; min-width: 0; }
  .sc-plabel { color: var(--sc-text-muted); font-size: var(--sc-font-size-small); font-weight: var(--sc-font-weight-semibold); margin: 0; }
  .sc-pfield > label { color: var(--sc-text-muted); font-size: var(--sc-font-size-small); font-weight: var(--sc-font-weight-semibold); }
  .sc-pname { display: inline-flex; align-items: center; gap: var(--sc-space-2xs); max-width: 100%; }
  input {
    min-height: var(--sc-size-control-md); padding: 0 var(--sc-space-xs); min-width: 0;
    background: var(--sc-input-bg); color: var(--sc-input-text);
    border: var(--sc-size-hairline) solid var(--sc-input-border); border-radius: var(--sc-input-radius); font: inherit;
  }
  input[aria-invalid='true'] { border-color: var(--sc-input-border-error); }
  .sc-pname input { width: min(22rem, 60vw); }
  .sc-pnum { width: 4.5rem; }
  .sc-pnum--wide { width: 8rem; }
  .sc-ledger { list-style: none; margin: 0; padding: 0; display: grid; width: 100%; max-height: 12rem; overflow-y: auto; }
  .sc-ledger li { padding: var(--sc-space-2xs) 0; border-block-end: var(--sc-size-hairline) solid var(--sc-border-subtle); font-variant-numeric: tabular-nums; }
  .sc-pcuts { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-xs) var(--sc-space-md); }
  .sc-pcuts form { display: inline-flex; align-items: center; gap: var(--sc-space-2xs); }
  .sc-perr { color: var(--sc-text-error); margin: 0; }
  .sc-pkeeps { display: grid; gap: var(--sc-space-xs); max-width: 62ch; }
  .sc-pkeeps p, .sc-pfield p { margin: 0; text-wrap: pretty; max-width: 62ch; }
  .sc-plast { display: grid; gap: var(--sc-space-3xs); padding: var(--sc-space-sm); border-radius: var(--sc-radius-md); background: var(--sc-surface-sunken); max-width: 62ch; }
  .sc-plast ul { margin: 0; padding-inline-start: var(--sc-space-md); }
  .sc-plast p { margin: 0; }
  @media (pointer: fine) { input { min-height: var(--sc-size-control-sm); } }
</style>
