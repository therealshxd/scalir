<script lang="ts">
  // Add a password to every file in the queue, or open the selected file with the password the
  // person knows and save a copy without it. The password is typed here, held in memory and never
  // saved or sent anywhere; it is cleared after a download. No strength meter and no rules about
  // what a password must contain.
  import { tick } from 'svelte';
  import type { ProtectSession } from '../protectSession.svelte';
  import Icon from '../ui/Icon.svelte';
  import { pdfs } from './model';

  interface Props {
    session: ProtectSession;
    mode: 'add' | 'remove';
    selected: number;
    /** Downloads the one file made (Remove a password). */
    onDownload?: (i: number) => void;
  }
  let { session, mode, selected, onDownload }: Props = $props();

  const uid = $props.id();
  let files = $derived(session.files);
  let form = $derived(session.form);
  let made = $derived(files.filter((f) => f.add.status === 'done').length);
  let working = $derived(files.some((f) => f.add.status === 'working'));
  let problems = $derived(files.filter((f) => f.add.status === 'refused' || f.add.status === 'error'));
  let needsTick = $derived(files.some((f) => f.add.refusal === 'signed'));
  let heading: HTMLElement | undefined = $state();
  let touchedAgain = $state(false);

  // The mismatch is told on leaving the second field and on submit, the empty field only on submit.
  let error = $derived(
    session.formError === 'Type a password to continue.'
      ? (form.submitted ? session.formError : null)
      : (form.submitted || touchedAgain ? session.formError : null),
  );

  async function add(e: SubmitEvent) {
    e.preventDefault();
    await session.lockAll();
    await tick();
    heading?.focus();
  }

  // ---- Remove ----
  let file = $derived(files[selected]);
  let typed = $state('');
  let opening = $state(false);
  $effect(() => { void selected; typed = ''; });
  async function remove(e?: SubmitEvent) {
    e?.preventDefault();
    if (!file) return;
    opening = true;
    await session.unlock(selected, typed);
    opening = false;
    typed = '';
    await tick();
    heading?.focus();
  }
</script>

{#if mode === 'add'}
  <div class="sc-pp-body">
    <h2 class="sc-pp-title" id="{uid}-h" tabindex="-1" bind:this={heading}>
      {#if made}{made === files.length ? `${pdfs(made)} locked` : `${made} of ${pdfs(files.length)} locked`}{:else}Add a password to {pdfs(files.length)}{/if}
    </h2>
    {#if made}
      <p class="sc-pp-p" role="status">{pdfs(made)} locked. Download is ready, at the top.</p>
    {:else}
      <p class="sc-pp-lead">Anyone who opens {files.length === 1 ? 'it' : 'them'} will need this password.</p>
    {/if}

    <form class="sc-pp-form" onsubmit={add} novalidate>
      <div class="sc-pp-field">
        <label for="{uid}-pw">Password</label>
        <input
          id="{uid}-pw" class="sc-pp-input" type={form.show ? 'text' : 'password'} autocomplete="new-password" autocapitalize="off" spellcheck="false"
          bind:value={form.password}
          aria-invalid={form.submitted && !form.password ? 'true' : undefined}
          aria-describedby="{uid}-hint {form.submitted && !form.password ? `${uid}-err` : ''}"
        />
        <p class="sc-small sc-muted" id="{uid}-hint">Longer is safer. A few words work well.</p>
      </div>
      <div class="sc-pp-field">
        <label for="{uid}-again">Type it again</label>
        <input
          id="{uid}-again" class="sc-pp-input" type={form.show ? 'text' : 'password'} autocomplete="new-password" autocapitalize="off" spellcheck="false"
          bind:value={form.again} onblur={() => { if (form.again) touchedAgain = true; }}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${uid}-err` : undefined}
        />
        {#if error}<p class="sc-pp-error" id="{uid}-err" role="alert">{error}</p>{/if}
      </div>
      <div class="sc-pp-row">
        <button type="button" class="sc-quiet" aria-pressed={form.show} onclick={() => (form.show = !form.show)}>
          <Icon name={form.show ? 'eye-off' : 'lock-open'} />{form.show ? 'Hide password' : 'Show password'}
        </button>
      </div>

      <p class="sc-small sc-muted">
        Keep it somewhere safe. If you forget it, nobody can open {files.length === 1 ? 'this file' : 'these files'}, including us. Scalir can&rsquo;t recover it.
        {files.length === 1 ? 'The file is' : 'The files are'} locked with AES-256. The password is never saved or sent anywhere.
      </p>

      {#if needsTick}
        <label class="sc-pp-check">
          <input type="checkbox" bind:checked={form.breakSignature} />
          <span>I understand the signature will be removed</span>
        </label>
      {/if}

      <div class="sc-pp-row">
        <button type="submit" class="sc-btn" class:sc-btn--primary={!made} class:sc-btn--secondary={!!made} disabled={working || !files.length}>
          <Icon name="lock" />{working ? 'Locking…' : made ? 'Add password again' : 'Add password'}
        </button>
      </div>
    </form>

    {#if problems.length}
      <ul class="sc-pp-problems" aria-label="Files that were left alone">
        {#each problems as f (f.id)}
          <li class="sc-pp-note sc-pp-note--warn"><Icon name="alert" /><span>{f.add.message}</span></li>
        {/each}
      </ul>
    {/if}
  </div>
{:else}
  <div class="sc-pp-body">
    {#if !file}
      <h2 class="sc-pp-title">Remove a password</h2>
    {:else if file.remove.status === 'done'}
      <h2 class="sc-pp-title" tabindex="-1" bind:this={heading}>Opened</h2>
      <p class="sc-pp-p" role="status"><strong>{file.name}</strong> no longer needs a password. It is saved as <span class="sc-fig">{file.remove.name}</span>.</p>
      <div class="sc-pp-row">
        <button type="button" class="sc-btn sc-btn--secondary" onclick={() => onDownload?.(selected)}>
          <Icon name="down" />Download PDF<span class="sc-vh">{' '}{file.remove.name}</span>
        </button>
      </div>
    {:else if file.opening === 'checking'}
      <h2 class="sc-pp-title">Opening {file.name}, on your device</h2>
    {:else if file.opening === 'damaged'}
      <h2 class="sc-pp-title" tabindex="-1" bind:this={heading}>{file.name} was left as it is</h2>
      <p class="sc-pp-error">This file is damaged or is not a PDF. Try saving it again from the app that made it.</p>
    {:else if file.opening === 'password' || file.opening === 'wrong-password'}
      <h2 class="sc-pp-title" tabindex="-1" bind:this={heading}>{file.name} has a password</h2>
      <form class="sc-pp-form" onsubmit={remove}>
        <div class="sc-pp-field">
          <label for="{uid}-open">Its password, to open it on this device</label>
          <input
            id="{uid}-open" class="sc-pp-input" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false"
            bind:value={typed} aria-describedby="{uid}-open-note" aria-invalid={file.remove.refusal === 'wrong-password' ? 'true' : undefined}
          />
        </div>
        {#if file.remove.refusal === 'wrong-password'}<p class="sc-pp-error" role="alert">{file.remove.message}</p>{/if}
        {#if file.remove.status === 'refused' || file.remove.status === 'error'}<p class="sc-pp-error" role="alert">{file.remove.message}</p>{/if}
        <p class="sc-small sc-muted" id="{uid}-open-note">The copy is saved without a password. It is never saved or sent anywhere. We only remove passwords you know: if you&rsquo;ve lost it, Scalir can&rsquo;t open this file, and doesn&rsquo;t try to guess it.</p>
        <div class="sc-pp-row">
          <button type="submit" class="sc-btn sc-btn--primary" disabled={!typed || opening}><Icon name="lock-open" />{opening ? 'Opening…' : 'Open and remove password'}</button>
        </div>
      </form>
    {:else if file.info?.encrypted && session.knows(selected)}
      <h2 class="sc-pp-title" tabindex="-1" bind:this={heading}>{file.name} has a password</h2>
      <p class="sc-pp-lead">You already gave it. Scalir saves a copy that opens without one.</p>
      <div class="sc-pp-row">
        <button type="button" class="sc-btn sc-btn--primary" disabled={opening} onclick={() => remove()}><Icon name="lock-open" />{opening ? 'Opening…' : 'Remove the password'}</button>
      </div>
      {#if file.remove.status === 'refused' || file.remove.status === 'error'}<p class="sc-pp-error" role="alert">{file.remove.message}</p>{/if}
    {:else if file.info?.encrypted}
      <h2 class="sc-pp-title" tabindex="-1" bind:this={heading}>{file.name} opens without a password</h2>
      <p class="sc-pp-p">It asks apps not to print or copy it. Scalir leaves those limits as they are.</p>
    {:else}
      <h2 class="sc-pp-title" tabindex="-1" bind:this={heading}>{file.name} doesn&rsquo;t have a password</h2>
      <p class="sc-pp-lead">There is nothing to remove.</p>
    {/if}
  </div>
{/if}

<style>
  .sc-pp-problems { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sc-space-xs); max-width: 40rem; }
</style>
