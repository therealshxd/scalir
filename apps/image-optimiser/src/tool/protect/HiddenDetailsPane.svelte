<script lang="ts">
  // Hidden details: what the selected PDF carries besides its pages, found first and removed
  // second. The scan runs as soon as the file is chosen and nothing is removed until a button says
  // so. After removal the saved copy is scanned again and the same table comes back, so the person
  // sees the result rather than being told. Values are real text, shown in full on this device.
  import { tick } from 'svelte';
  import type { ProtectSession } from '../protectSession.svelte';
  import { DETAIL_TITLES } from '../protectSession.svelte';
  import type { DetailGroup, DetailItem } from '../../pdf/details';
  import { DETAIL_GROUPS } from '../../pdf/details';
  import Icon from '../ui/Icon.svelte';
  import Mark from './Mark.svelte';
  import FileName from '../ui/FileName.svelte';
  import { fmtBytes } from '../ui/format';
  import { plural } from './model';

  interface Props { session: ProtectSession; selected: number; onDownload: (i: number) => void }
  let { session, selected, onDownload }: Props = $props();

  const uid = $props.id();
  let file = $derived(session.files[selected]);
  let d = $derived(file?.details);
  let heading: HTMLElement | undefined = $state();
  let announce = $state('');

  $effect(() => { if (file && file.opening !== 'checking') void session.scan(selected); });

  let groups = $derived(
    d?.scan ? DETAIL_GROUPS.filter((g) => d.scan!.counts[g] > 0).map((g) => ({ id: g, items: d!.scan!.items.filter((i) => i.group === g) })) : [],
  );
  let count = $derived(file ? session.selectedCount(selected) : 0);
  let others = $derived(session.files.filter((f, i) => i !== selected && f.details.scan && f.details.status === 'found').length);
  let onlyTitle = $derived(!!d?.scan && d.scan.items.length > 0 && d.scan.items.every((i) => i.group === 'title'));
  const LONG = 160;

  const blurb = (g: DetailGroup, n: number): string => {
    const q = (k: number, one: string, many = `${one}s`) => plural(k, one, many);
    switch (g) {
      case 'author': return `${q(n, 'detail')} about who made it`;
      case 'history': return n === 1 ? 'Earlier versions are kept inside the file' : `${n} kinds of edit history are kept inside the file`;
      case 'attachments': return q(n, 'attached file');
      case 'scripts': return q(n, 'script or action');
      case 'comments': return q(n, 'comment or note');
      case 'forms': return q(n, 'form field', 'form fields');
      case 'layers': return q(n, 'hidden layer');
      case 'thumbnails': return 'Small stored pictures of the pages';
      case 'app-data': return 'Private data left by other programs';
      default: return 'The name screen readers announce';
    }
  };

  async function remove() {
    await session.strip(selected);
    await tick();
    heading?.focus();
    const r = session.files[selected]?.details.result;
    if (r) announce = `Removed ${r.removed.length} of ${r.was.length} details from ${file.name}. Scanned again: ${r.scan.items.some((i) => i.group !== 'title' && d?.groups[i.group]) ? 'some details remain' : 'nothing found'}.`;
  }
  async function removeAll() {
    await session.stripAll(selected);
    await tick();
    heading?.focus();
  }

  const valueOf = (i: DetailItem) => i.value ?? (i.size !== undefined ? fmtBytes(i.size) : '');
</script>

<div class="sc-pp-body">
  {#if !file}
    <h2 class="sc-pp-title">Hidden details</h2>
  {:else if d?.status === 'idle' || d?.status === 'scanning' || file.opening === 'checking'}
    <h2 class="sc-pp-title">Looking inside <FileName name={file.name} />, on your device</h2>
    <div class="sc-pp-skeleton" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  {:else if d?.status === 'refused' && d.refusal && (d.refusal === 'password' || d.refusal === 'wrong-password')}
    <h2 class="sc-pp-title" tabindex="-1" bind:this={heading}>{file.name} has a password</h2>
    <p class="sc-pp-p">Open it first, with its password, in <strong>Remove a password</strong>. Then its hidden details can be looked at here.</p>
  {:else if d?.status === 'error'}
    <h2 class="sc-pp-title" tabindex="-1" bind:this={heading}>{file.name} was left as it is</h2>
    <p class="sc-pp-error" role="alert">{d.message}</p>
  {:else if d?.status === 'nothing'}
    <h2 class="sc-pp-title" tabindex="-1" bind:this={heading}>Nothing hidden here</h2>
    <p class="sc-pp-p">There is nothing to remove from <strong>{file.name}</strong>.</p>
  {:else if d?.status === 'done' && d.result}
    {@const r = d.result}
    <h2 class="sc-pp-title" tabindex="-1" bind:this={heading}><Mark kind="tick" />Removed {r.removed.length} of {r.was.length} {r.was.length === 1 ? 'detail' : 'details'} in {file.name}</h2>
    <p class="sc-pp-p">We scanned the saved copy again.</p>
    <div class="sc-pp-ledger sc-pp-ledger--two" role="table" aria-label="The saved copy, scanned again">
      {#each DETAIL_GROUPS.filter((g) => d.scan!.counts[g] > 0) as g (g)}
        {@const now = r.scan.items.filter((i) => i.group === g)}
        <div class="sc-pp-lrow" role="row">
          <span role="cell">{DETAIL_TITLES[g]}</span>
          <span role="cell" class="sc-pp-num">
            {#if now.length === 0}<span class="sc-ok">Nothing found now</span>
            {:else if g === 'title'}Kept: &ldquo;{now[0].value}&rdquo;
            {:else if !d.groups[g]}Kept: {plural(now.length, 'detail')}
            {:else}{plural(now.length, 'detail')} still there{/if}
          </span>
        </div>
      {/each}
      <div class="sc-pp-lrow sc-pp-lrow--total" role="row">
        <span role="cell">Size</span>
        <span role="cell" class="sc-pp-num"><span class="sc-fig">{fmtBytes(r.before)}</span> to <span class="sc-fig">{fmtBytes(r.after)}</span></span>
      </div>
    </div>
    {#if r.stillThere.length}
      <p class="sc-pp-note sc-pp-note--warn"><Icon name="alert" /><span>{plural(r.stillThere.length, 'detail')} you chose could not be removed and {r.stillThere.length === 1 ? 'is' : 'are'} still in the file: {r.stillThere.map((i) => i.label).join(', ')}.</span></p>
    {/if}
    <p class="sc-small sc-muted">Details inside pictures, such as a photo&rsquo;s location, aren&rsquo;t changed here. Remove those in the Images tab.</p>
    <details class="sc-pp-disclosure">
      <summary>Show what was removed</summary>
      <dl class="sc-pp-dl">
        {#each r.was as it (it.id)}<div><dt>{it.label}</dt><dd>{valueOf(it)}</dd></div>{/each}
      </dl>
    </details>
    <div class="sc-pp-row">
      <button type="button" class="sc-btn sc-btn--secondary" onclick={() => onDownload(selected)}>
        <Icon name="down" />Download PDF<span class="sc-vh">{' '}{r.name}</span>
      </button>
    </div>
    <span class="sc-vh" role="status">{announce}</span>
  {:else if d?.status === 'refused'}
    <h2 class="sc-pp-title" tabindex="-1" bind:this={heading}>{file.name} was left as it is</h2>
    <p class="sc-pp-note sc-pp-note--warn" role="alert"><Icon name="alert" /><span>{d.message}</span></p>
  {:else if d && d.scan}
    <div class="sc-pp-headrow">
      <div>
        <h2 class="sc-pp-title" tabindex="-1" bind:this={heading}>
          {#if onlyTitle}{file.name} carries only its title{:else}We found {plural(d.scan.items.length, 'hidden detail')} in {file.name}{/if}
        </h2>
        <p class="sc-small sc-muted">{plural(d.scan.pages, 'page')}. Nothing has been sent anywhere.</p>
      </div>
      <button type="button" class="sc-btn sc-btn--secondary" disabled={!count || d.status === 'working'} onclick={remove} aria-describedby="{uid}-count">
        {d.status === 'working' ? 'Making a clean copy…' : `Remove ${count} selected`}<span class="sc-vh">{' '}{count === 1 ? 'detail' : 'details'}</span>
      </button>
    </div>
    <span class="sc-vh" id="{uid}-count" aria-live="polite">{plural(count, 'detail')} selected to remove</span>
    {#if d.status === 'working'}
      <div class="sc-pp-progress" aria-hidden="true" style="--sc-pp-progress: 66%"><i></i></div>
    {/if}
    {#if others}
      <p><button type="button" class="sc-quiet" onclick={removeAll}>Apply these choices to all {session.files.length} files</button></p>
    {/if}

    <div class="sc-pp-groups">
      {#each groups as g (g.id)}
        <fieldset class="sc-pp-group" aria-describedby="{uid}-{g.id}-s">
          <legend class="sc-vh">{DETAIL_TITLES[g.id]}, {plural(g.items.length, 'detail')} found</legend>
          <label class="sc-pp-grouphead">
            <input type="checkbox" checked={!!d.groups[g.id]} onchange={(e) => session.tickGroup(selected, g.id, e.currentTarget.checked)} />
            <span class="sc-pp-groupname">{DETAIL_TITLES[g.id]}</span>
            <span class="sc-small sc-muted" id="{uid}-{g.id}-s">{blurb(g.id, g.items.length)}{g.id === 'title' ? '. Keep it: screen readers use the title.' : ''}</span>
          </label>
          <dl class="sc-pp-dl">
            {#each g.items as it (it.id)}
              <div>
                <dt>
                  {#if g.id === 'attachments' && g.items.length > 1 && d.groups[g.id]}
                    <label class="sc-pp-itemtick"><input type="checkbox" checked={!d.kept.includes(it.id)} onchange={(e) => session.tickItem(selected, it.id, e.currentTarget.checked)} />
                      {it.label}<span class="sc-vh">, remove this one</span></label>
                  {:else}{it.label}{/if}
                </dt>
                <dd>
                  {#if valueOf(it).length > LONG}
                    <details class="sc-pp-more"><summary>{valueOf(it).slice(0, LONG)}…<span class="sc-pp-showall"> Show all</span></summary>{valueOf(it)}</details>
                  {:else}{valueOf(it)}{/if}
                </dd>
              </div>
            {/each}
          </dl>
        </fieldset>
      {/each}
    </div>
  {/if}
</div>

<style>
  .sc-pp-skeleton { display: grid; gap: var(--sc-space-xs); max-width: 40rem; }
  .sc-pp-skeleton i { display: block; height: var(--sc-space-xl); border-radius: var(--sc-radius-sm); background: var(--sc-surface-sunken); }
  .sc-pp-headrow { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: var(--sc-space-sm) var(--sc-space-lg); }
  .sc-pp-groups { display: grid; max-width: 48rem; }
  .sc-pp-group { margin: 0; padding: var(--sc-space-sm) 0 var(--sc-space-md); border: 0; border-block-start: var(--sc-size-hairline) solid var(--sc-ledger-rule); min-width: 0; }
  .sc-pp-grouphead { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: var(--sc-space-xs); align-items: center; min-height: var(--sc-size-control-md); cursor: pointer; }
  .sc-pp-grouphead input { width: 1.25rem; height: 1.25rem; grid-row: 1 / span 2; }
  .sc-pp-grouphead .sc-small { grid-column: 2; }
  .sc-pp-groupname { font-weight: var(--sc-font-weight-bold); }
  .sc-pp-dl { margin: var(--sc-space-2xs) 0 0; padding-inline-start: var(--sc-space-xl); display: grid; gap: var(--sc-space-3xs); }
  .sc-pp-dl > div { display: grid; grid-template-columns: minmax(8rem, 12rem) minmax(0, 1fr); gap: var(--sc-space-sm); }
  .sc-pp-dl dt { color: var(--sc-text-muted); }
  .sc-pp-dl dd { margin: 0; font-weight: var(--sc-font-weight-semibold); overflow-wrap: anywhere; user-select: text; }
  .sc-pp-itemtick { display: inline-flex; align-items: center; gap: var(--sc-space-xs); min-height: var(--sc-size-control-md); }
  .sc-pp-more summary { cursor: pointer; font-weight: var(--sc-font-weight-semibold); }
  .sc-pp-showall { color: var(--sc-text-link); text-decoration: underline; }
  .sc-pp-more[open] .sc-pp-showall { display: none; }
  .sc-pp-more[open] summary { display: none; }
  .sc-pp-ledger--two { grid-template-columns: minmax(0, 1fr) auto; }
  .sc-pp-ledger--two > .sc-pp-lrow { grid-template-columns: subgrid; }
  @media (max-width: 719px) {
    .sc-pp-dl > div { grid-template-columns: minmax(0, 1fr); }
    .sc-pp-dl { padding-inline-start: 0; }
  }
</style>
