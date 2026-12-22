<script lang="ts">
  // Redact: the page strip (left), one big page with the mark tools (centre) and the marks panel
  // (right). Applying swaps the page for the check ledger, and the person sees the result of the
  // check on the very file they will download. The panes sit in the grid ProtectPane gives them.
  import { tick } from 'svelte';
  import type { ProtectSession } from '../protectSession.svelte';
  import PageStrip from './PageStrip.svelte';
  import PageStage from './PageStage.svelte';
  import MarksPanel from './MarksPanel.svelte';
  import VerifyLedger from './VerifyLedger.svelte';
  import Icon from '../ui/Icon.svelte';
  import { saveBlob } from '../files';
  import type { UiMark } from './model';

  interface Props {
    session: ProtectSession;
    selected: number;
    onChangeFile: () => void;
    onChooseFiles: () => void;
  }
  let { session, selected, onChangeFile }: Props = $props();

  const uid = $props.id();
  let file = $derived(session.files[selected]);
  let r = $derived(session.redact);
  let stage: PageStage | undefined = $state();
  let typed = $state('');
  let unlocking = $state(false);
  let heading: HTMLElement | undefined = $state();

  $effect(() => { if (file && (!session.redact || session.redact.file !== selected)) void session.openRedact(selected); });

  async function goTo(m: UiMark) {
    session.setPage(m.page);
    await tick();
    await tick();
    stage?.focusOn(m.id);
  }
  function download() {
    const res = session.redact?.result;
    if (!res || session.redact?.phase !== 'passed') return;
    saveBlob(new Blob([res.bytes as BlobPart], { type: 'application/pdf' }), res.name);
  }
  async function unlock(e: SubmitEvent) {
    e.preventDefault();
    unlocking = true;
    await session.unlockRedact(typed);
    unlocking = false;
    typed = '';
  }
  let ticked = $state(false);
  let showing = $derived(!!r && (r.phase === 'marking' || r.phase === 'confirm'));
  let ledger = $derived(!!r && ['applying', 'passed', 'failed', 'checkError'].includes(r.phase));
</script>

{#if r && file && !(r.phase === 'opening' || r.phase === 'refused')}
  <PageStrip {session} redact={r} others={Math.max(0, session.files.length - 1)} onChange={onChangeFile} />
  <section class="sc-pane sc-pane--compare sc-rp-centre" aria-label="The page">
    {#if showing}
      <PageStage bind:this={stage} {session} redact={r} />
    {:else if ledger}
      <VerifyLedger {session} redact={r} fileName={file.name} pages={r.sizes.length} />
    {:else if r.phase === 'error'}
      <div class="sc-pp-body">
        <h2 class="sc-pp-title" tabindex="-1" bind:this={heading}>Could not apply the marks</h2>
        <p class="sc-pp-error" role="alert">{r.message}</p>
        <div class="sc-pp-row">
          <button type="button" class="sc-btn sc-btn--primary" onclick={() => session.apply(r!.breakSignature)}>Try again</button>
          <button type="button" class="sc-btn sc-btn--secondary" onclick={() => session.backToMarks()}>Back to marks</button>
        </div>
      </div>
    {:else if r.phase === 'signed'}
      <div class="sc-pp-body">
        <h2 class="sc-pp-title">{file.name} is digitally signed</h2>
        <p class="sc-pp-p" role="alert">Redacting it removes the signature. Your original isn&rsquo;t changed.</p>
        <label class="sc-pp-check"><input type="checkbox" bind:checked={ticked} onchange={() => (r!.breakSignature = ticked)} /><span>I understand the signature will be removed</span></label>
        <div class="sc-pp-row">
          <button type="button" class="sc-btn sc-btn--primary" disabled={!ticked} onclick={() => session.apply(true)}>Go ahead</button>
          <button type="button" class="sc-btn sc-btn--secondary" onclick={() => { ticked = false; session.backToMarks(); }}>Leave it alone</button>
        </div>
      </div>
    {:else if r.phase === 'cannot'}
      <div class="sc-pp-body">
        <h2 class="sc-pp-title">We couldn&rsquo;t remove this safely</h2>
        <p class="sc-pp-p" role="alert">{r.message} (Reason: the words are inside a part of the file we can&rsquo;t rewrite.) You can turn every page into a picture instead. The file will be larger and its text can&rsquo;t be selected or searched.</p>
        <div class="sc-pp-row">
          <button type="button" class="sc-btn sc-btn--primary" onclick={() => session.toPictures()}>Turn every page into a picture</button>
          <button type="button" class="sc-btn sc-btn--secondary" onclick={() => session.backToMarks()}>Back to marks</button>
        </div>
      </div>
    {/if}
  </section>
  <MarksPanel {session} redact={r} onGoTo={goTo} onDownload={download} />
{:else}
  <section class="sc-pane sc-pane--compare sc-rp-wide" aria-labelledby="{uid}-h">
    <div class="sc-pp-body">
      {#if !file}
        <h2 class="sc-pp-title" id="{uid}-h">Redact</h2>
      {:else if !r || r.phase === 'opening'}
        <h2 class="sc-pp-title" id="{uid}-h">Opening {file.name}, on your device</h2>
        <div class="sc-rp-skel" aria-hidden="true"></div>
      {:else if r.refusal === 'password' || r.refusal === 'wrong-password'}
        <Icon name="lock" class="sc-rp-lock" />
        <h2 class="sc-pp-title" id="{uid}-h" tabindex="-1" bind:this={heading}>{file.name} has a password</h2>
        <form class="sc-pp-form" onsubmit={unlock}>
          <div class="sc-pp-field">
            <label for="{uid}-pw">Its password, to open it on this device</label>
            <input id="{uid}-pw" class="sc-pp-input" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" bind:value={typed} aria-invalid={r.refusal === 'wrong-password' ? 'true' : undefined} />
          </div>
          {#if r.refusal === 'wrong-password'}<p class="sc-pp-error" role="alert">That password didn&rsquo;t work. Check it and try again.</p>{/if}
          <p class="sc-small sc-muted">The redacted copy keeps the same password. It is never saved or sent anywhere.</p>
          <div class="sc-pp-row"><button type="submit" class="sc-btn sc-btn--primary" disabled={!typed || unlocking}>{unlocking ? 'Opening…' : 'Open'}</button></div>
        </form>
      {:else}
        <h2 class="sc-pp-title" id="{uid}-h" tabindex="-1" bind:this={heading}>{file.name} was left as it is</h2>
        <p class="sc-pp-error" role="alert">{r.message || 'Could not open this file.'}</p>
      {/if}
    </div>
  </section>
{/if}

<style>
  .sc-rp-centre { min-width: 0; }
  .sc-rp-wide { grid-column: 2 / -1; }
  .sc-rp-skel { height: calc(var(--sc-space-3xl) * 4); max-width: 30rem; border-radius: var(--sc-radius-md); background: var(--sc-surface-sunken); }
  :global(.sc-rp-lock) { width: var(--sc-space-xl); height: var(--sc-space-xl); color: var(--sc-text-muted); }
</style>
