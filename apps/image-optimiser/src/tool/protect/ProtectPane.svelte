<script lang="ts" module>
  /** What the top bar shows while this job is open. */
  export interface ProtectBar {
    /** The totals line: "2 PDFs, ready", or "9 marks on 4 pages". */
    totals: string;
    /** The one primary of the bar, or null for none (Redact keeps its primary in the marks panel). */
    primary: { label: string; run: () => void | Promise<void> } | null;
    secondary: { label: string; run: () => void | Promise<void> } | null;
  }
  export interface ProtectNotice { text: string; kind: 'info' | 'warn' | 'error' }
</script>

<script lang="ts">
  // The Protect and clean job: the four things to do to a PDF (Add a password, Remove a password,
  // Redact, Hidden details) as pills, and the screen for the one chosen. Self-contained: it makes its
  // own session (src/tool/protectSession.svelte.ts) and draws its own panes, so the host only gives
  // it the queue's files, the passwords it already knows, a way to make the PDF worker, and
  // callbacks for notices and for the top bar.
  //
  // Mounting it (FullApp, in place of the placeholder), inside the job's <main class="sc-panes">:
  //   <ProtectPane
  //     files={pdf.queue}                       // { name, bytes }[]; the compressor's queue is fine
  //     passwordFor={(i) => pdf.passwordFor(i)} // optional: a password the compressor was given
  //     createWorker={() => new Worker(new URL('../lib/pdf.worker.ts', import.meta.url), { type: 'module' })}
  //     bind:pill  bind:selected
  //     dragging={drop.dragging}
  //     onChooseFiles={chooseFiles}
  //     onNotice={(n) => say(n)}                // { text, kind, action? } or null
  //     onBar={(b) => (bar = b)}                // totals text, primary and secondary for the top bar
  //     notice={noticeSlot}
  //   />
  // It renders the pills row and the panes; give it the grid below the job switch.
  import { onDestroy, untrack, type Snippet } from 'svelte';
  import { createProtectSession } from '../protectSession.svelte';
  import type { PdfWorkerLike } from '../pdfSession.svelte';
  import { canPickFolder, downloadResult, downloadZip, saveToFolder } from '../files';
  import type { RowResult } from '../session.svelte';
  import Icon from '../ui/Icon.svelte';
  import FileName from '../ui/FileName.svelte';
  import PasswordForm from './PasswordForm.svelte';
  import HiddenDetailsPane from './HiddenDetailsPane.svelte';
  import RedactPane from './RedactPane.svelte';
  import { PILLS, pdfs, plural, pagesWithMarks, type Pill } from './model';
  import './protect.css';

  interface Props {
    files: readonly { name: string; bytes: Uint8Array }[];
    passwordFor?: (i: number) => string | undefined;
    createWorker: () => PdfWorkerLike;
    pill?: Pill;
    selected?: number;
    dragging?: boolean;
    onChooseFiles: () => void;
    onNotice?: (n: ProtectNotice | null) => void;
    onBar?: (b: ProtectBar) => void;
    notice?: Snippet;
    track?: (event: string, data?: Record<string, unknown>) => void;
  }
  let {
    files, passwordFor, createWorker, pill = $bindable('add'), selected = $bindable(0), dragging = false,
    onChooseFiles, onNotice = () => {}, onBar = () => {}, notice, track,
  }: Props = $props();

  const session = createProtectSession({ createWorker: untrack(() => createWorker), track: untrack(() => track) });
  onDestroy(() => session.destroy());
  const uid = $props.id();

  $effect(() => {
    const list = files.map((f) => ({ name: f.name, bytes: f.bytes }));
    const known = passwordFor;
    untrack(() => session.sync(list, known));
  });
  $effect(() => { const n = files.length; untrack(() => { if (selected > n - 1) selected = Math.max(0, n - 1); }); });

  // ---- The pills, and the phone's one line ----
  let narrow = $state(false);
  let pillsOpen = $state(false);
  $effect(() => {
    const mq = matchMedia('(max-width: 719px)');
    narrow = mq.matches;
    const on = () => (narrow = mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });
  const current = $derived(PILLS.find((p) => p.id === pill)!);
  const collapsed = $derived(narrow && files.length > 0 && !pillsOpen);
  function pick(p: Pill) {
    pill = p;
    pillsOpen = false;
    onNotice(null);
    if (p !== 'redact') session.closeRedact();
  }

  // ---- The top bar ----
  const asRows = (list: { name: string; bytes: Uint8Array }[]) =>
    list.map((o) => ({ status: 'ok', outName: o.name, outBytes: o.bytes, outType: 'application/pdf' })) as unknown as RowResult[];

  async function downloadAll() {
    const out = session.outputs(pill as 'add');
    try {
      if (out.length === 1) downloadResult(asRows(out)[0]);
      else await downloadZip(asRows(out));
    } catch {
      onNotice({ text: 'Could not make the ZIP. Try again, or download the files one by one.', kind: 'error' });
      return;
    }
    // The password that was added is forgotten as soon as the files are with the person.
    if (pill === 'add') session.forgetPassword();
  }
  async function saveFolder() {
    try {
      const n = await saveToFolder(asRows(session.outputs(pill as 'add')));
      if (n === null) return;
      onNotice({ text: n === 1 ? 'Saved 1 file to the folder you chose.' : `Saved ${n} files to the folder you chose.`, kind: 'info' });
      if (pill === 'add') session.forgetPassword();
    } catch {
      onNotice({ text: 'Could not save to that folder. Try Download all (ZIP) instead.', kind: 'error' });
    }
  }
  function oneDownload(i: number) {
    const f = session.files[i];
    const job = pill === 'remove' ? f?.remove : null;
    const out = pill === 'details' ? f?.details.result : job?.status === 'done' ? { name: job.name!, bytes: job.bytes! } : null;
    if (out) downloadResult(asRows([out])[0]);
  }

  let bar = $derived.by((): ProtectBar => {
    const n = files.length;
    if (pill === 'redact') {
      const marks = session.redact?.marks ?? [];
      return { totals: marks.length ? `${plural(marks.length, 'mark')} on ${plural(pagesWithMarks(marks), 'page')}` : n ? 'No marks yet' : 'No PDFs yet', primary: null, secondary: null };
    }
    const out = session.outputs(pill);
    const word = pill === 'add' ? 'locked' : pill === 'remove' ? 'opened' : 'ready';
    const totals = !n ? 'No PDFs yet' : out.length ? `${pdfs(n)}, ${out.length === n ? word : `${out.length} ${word}`}` : pdfs(n);
    return {
      totals,
      primary: out.length ? { label: out.length === 1 ? 'Download PDF' : 'Download all (ZIP)', run: downloadAll } : null,
      secondary: out.length && canPickFolder ? { label: 'Save all to folder', run: saveFolder } : null,
    };
  });
  $effect(() => { onBar(bar); });

  // ---- The left pane: the files, with what is true of each ----
  function rowNote(i: number): string {
    const f = session.files[i];
    if (!f) return '';
    if (f.opening === 'checking') return 'Opening…';
    if (pill === 'add') return f.add.status === 'done' ? 'Locked' : f.add.status === 'working' ? 'Locking…' : f.add.status === 'refused' || f.add.status === 'error' ? 'Left alone' : f.opening === 'password' ? 'Has a password' : 'Ready';
    if (pill === 'remove') return f.remove.status === 'done' ? 'Opened' : f.opening === 'password' || f.opening === 'wrong-password' ? 'Has a password' : f.info?.encrypted ? 'Has limits' : 'No password';
    if (pill === 'details') {
      const d = f.details;
      return d.status === 'done' ? `Removed ${d.result?.removed.length ?? 0}` : d.status === 'found' ? `Found ${d.scan?.items.length ?? 0}` : d.status === 'nothing' ? 'Found 0' : d.status === 'scanning' ? 'Looking…' : d.status === 'refused' ? 'Left alone' : '';
    }
    return '';
  }
  const locks = (i: number) => session.files[i]?.opening === 'password' || session.files[i]?.opening === 'wrong-password';
  function onListKey(e: KeyboardEvent, i: number) {
    const to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : -1;
    if (to < 0 || to >= files.length) return;
    e.preventDefault();
    selected = to;
    (e.currentTarget as HTMLElement).closest('ul')?.querySelectorAll<HTMLButtonElement>('.sc-pq-item')[to]?.focus();
  }

  let changing = $state(false);
  function changeFile() {
    if (files.length > 1) changing = !changing;
    else onChooseFiles();
  }
  $effect(() => { if (pill !== 'redact') changing = false; });

  const empty = $derived(files.length === 0);
  const emptyText = $derived(
    pill === 'redact'
      ? { h: 'Drop a PDF to black out words or areas', p: 'You mark them, we remove them from a copy, then check the copy before you download it.' }
      : pill === 'details'
        ? { h: 'Drop a PDF to see what\u2019s hidden in it', p: 'Author, software, edit history, attachments and scripts. You choose what to remove.' }
        : pill === 'add'
          ? { h: 'Drop PDFs to add a password', p: 'A password in AES-256, entered twice. It applies to every file in the queue.' }
          : { h: 'Drop a PDF to remove its password', p: 'You open it with the password you know, and save a copy without one.' },
  );
</script>

<div class="sc-pp" data-pill={pill}>
  <section class="sc-pp-band" aria-label="What to do">
    {#if collapsed}
      <p class="sc-pp-for">For this: <strong>{current.label}</strong> <button type="button" class="sc-quiet" aria-expanded="false" onclick={() => (pillsOpen = true)}>Change<span class="sc-vh">{' '}what to do</span></button></p>
    {:else}
      <p class="sc-pp-q" id="{uid}-q">What do you want to do to this PDF?</p>
      <div class="sc-pp-pills" role="group" aria-labelledby="{uid}-q">
        {#each PILLS as p (p.id)}
          <button type="button" class="sc-pill" aria-pressed={pill === p.id} data-track="pdf-protect-pill" data-track-value={p.label} onclick={() => pick(p.id)}>{p.label}</button>
        {/each}
      </div>
    {/if}
  </section>

  <div class="sc-pp-panes" class:sc-pp-panes--redact={pill === 'redact' && !empty} class:sc-pp-panes--empty={empty}>
    {#if empty}
      <section class="sc-pane sc-pane--compare" aria-labelledby="{uid}-eh">
        <div class="sc-pp-body">
          {@render notice?.()}
          <div class="sc-pp-empty" class:sc-pp-empty--active={dragging}>
            <Icon name="upload" class="sc-pp-empty-icon" />
            <h2 class="sc-pp-empty-h" id="{uid}-eh">{dragging ? 'Drop to start' : emptyText.h}</h2>
            <p class="sc-pp-lead">{emptyText.p}</p>
            <button type="button" class="sc-btn sc-btn--primary sc-btn--lg" onclick={onChooseFiles}>Choose files</button>
            <p class="sc-small sc-muted"><span class="sc-pp-dot" aria-hidden="true"></span>Nothing is uploaded. Your PDFs stay on this device.</p>
          </div>
        </div>
      </section>
    {:else if pill === 'redact'}
      {#if changing}
        <section class="sc-pane sc-pane--queue" aria-label="Choose a file">
          <div class="sc-pane-head"><h2>Change file</h2><button type="button" class="sc-quiet" onclick={() => (changing = false)}>Done</button></div>
          <div class="sc-pane-body"><ul class="sc-pq-list">
            {#each files as f, i (i)}
              <li><button type="button" class="sc-pq-item" aria-current={i === selected ? 'true' : undefined} onclick={() => { selected = i; changing = false; }}><span class="sc-pq-name"><FileName name={f.name} /></span></button></li>
            {/each}
          </ul></div>
        </section>
        <section class="sc-pane sc-pane--compare sc-pp-span"><div class="sc-pp-body"><p class="sc-pp-lead">Choose the file to redact. Marks on the file you were on are cleared.</p></div></section>
      {:else}
        <RedactPane {session} {selected} onChangeFile={changeFile} {onChooseFiles} />
      {/if}
    {:else}
      <section class="sc-pane sc-pane--queue" aria-labelledby="{uid}-qh">
        <div class="sc-pane-head">
          <h2 id="{uid}-qh">Files <span class="sc-fig sc-muted sc-small">{files.length}</span></h2>
          <button type="button" class="sc-quiet" onclick={onChooseFiles}><Icon name="plus" />Add files</button>
        </div>
        <div class="sc-pane-body">
          <ul class="sc-pq-list" aria-label="Your PDFs">
            {#each files as f, i (i)}
              <li>
                <button type="button" class="sc-pq-item" aria-current={i === selected ? 'true' : undefined} tabindex={i === selected ? 0 : -1} onclick={() => (selected = i)} onkeydown={(e) => onListKey(e, i)}>
                  {#if locks(i)}<Icon name="lock" class="sc-pq-lock" />{:else}<Icon name="doc" class="sc-pq-lock" />{/if}
                  <span class="sc-pq-text">
                    <span class="sc-pq-name"><FileName name={f.name} /></span>
                    <span class="sc-small sc-muted sc-pq-note">{#if locks(i)}<span class="sc-vh">Needs a password. </span>{/if}{rowNote(i)}</span>
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        </div>
      </section>
      <section class="sc-pane sc-pane--compare" aria-label={current.label}>
        {@render notice?.()}
        {#if pill === 'add'}
          <PasswordForm {session} mode="add" {selected} />
        {:else if pill === 'remove'}
          <PasswordForm {session} mode="remove" {selected} onDownload={oneDownload} />
        {:else}
          <HiddenDetailsPane {session} {selected} onDownload={oneDownload} />
        {/if}
      </section>
    {/if}
  </div>
</div>

<style>
  .sc-pp { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; background: var(--sc-surface-ground); }
  .sc-pp-band { padding: var(--sc-space-sm) var(--sc-space-lg); background: var(--sc-surface-sunken); border-block-end: var(--sc-size-hairline) solid var(--sc-pane-border); display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-xs) var(--sc-space-lg); }
  .sc-pp-q, .sc-pp-for { margin: 0; font-weight: var(--sc-font-weight-bold); }
  .sc-pp-pills { display: flex; flex-wrap: wrap; gap: var(--sc-space-xs); }
  @media (pointer: fine) { .sc-pp-pills :global(.sc-pill) { min-height: var(--sc-size-control-sm); padding-inline: var(--sc-space-sm); font-size: var(--sc-font-size-small); } }

  .sc-pp-panes { display: grid; grid-template-columns: calc(var(--sc-space-3xl) * 5) minmax(0, 1fr); flex: 1 1 auto; min-height: 0; }
  .sc-pp-panes--redact { grid-template-columns: calc(var(--sc-space-3xl) * 2 + var(--sc-space-xs)) minmax(0, 1fr) calc(var(--sc-space-3xl) * 5 + var(--sc-space-xl) + var(--sc-space-xs) + var(--sc-space-lg)); }
  .sc-pp-panes--empty { grid-template-columns: minmax(0, 1fr); }
  .sc-pp-panes > :global(.sc-pane), .sc-pp-panes > :global(.sc-pp-marks) { min-width: 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; background: var(--sc-pane-bg); scrollbar-width: thin; scrollbar-color: var(--sc-border-subtle) var(--sc-surface-sunken); }
  .sc-pp-panes > :global(.sc-pane--compare) { background: var(--sc-surface-ground); container: sc-tool / inline-size; }
  .sc-pp-panes > :global(.sc-pane--queue) { border-inline-end: var(--sc-size-hairline) solid var(--sc-pane-border); }
  .sc-pp-panes > :global(.sc-pp-marks) { border-inline-start: var(--sc-size-hairline) solid var(--sc-pane-border); }
  .sc-pp-span { grid-column: 2 / -1; }
  .sc-pp :global(.sc-pane-head) {
    display: flex; align-items: center; justify-content: space-between; gap: var(--sc-space-sm);
    min-height: var(--sc-pane-header-height); padding-inline: var(--sc-space-md);
    border-block-end: var(--sc-size-hairline) solid var(--sc-pane-border);
  }
  .sc-pp :global(.sc-pane-head h2) { font-size: var(--sc-font-size-body); font-weight: var(--sc-font-weight-bold); line-height: var(--sc-font-leading-snug); }
  .sc-pp :global(.sc-pane--queue .sc-pane-body) { padding: var(--sc-space-sm); }

  .sc-pq-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sc-space-2xs); }
  .sc-pq-item {
    display: flex; align-items: center; gap: var(--sc-space-sm); width: 100%; padding: var(--sc-space-xs);
    border: var(--sc-size-hairline) solid transparent; border-radius: var(--sc-radius-md); background: var(--sc-surface-clear);
    color: var(--sc-text-primary); text-align: start; min-height: var(--sc-size-control-lg);
  }
  .sc-pq-item:hover { background: var(--sc-queue-item-bg-hover); }
  .sc-pq-item[aria-current='true'] { background: var(--sc-queue-item-bg-selected); border-color: var(--sc-queue-item-border-selected); }
  .sc-pq-item :global(.sc-pq-lock) { color: var(--sc-text-muted); }
  .sc-pq-text { display: grid; min-width: 0; }
  .sc-pq-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: var(--sc-font-weight-semibold); }

  .sc-pp-empty {
    display: flex; flex-direction: column; align-items: center; text-align: center; gap: var(--sc-space-sm);
    padding: var(--sc-space-2xl) var(--sc-space-lg); background: var(--sc-dropzone-bg);
    border: var(--sc-size-hairline) dashed var(--sc-dropzone-border); border-radius: var(--sc-dropzone-radius);
  }
  .sc-pp-empty--active { background: var(--sc-dropzone-bg-active); border-style: solid; border-color: var(--sc-dropzone-border-active); }
  .sc-pp-empty :global(.sc-pp-empty-icon) { width: var(--sc-space-xl); height: var(--sc-space-xl); color: var(--sc-action-primary); }
  .sc-pp-empty-h { font-size: var(--sc-font-size-heading); font-weight: var(--sc-font-weight-bold); line-height: var(--sc-font-leading-snug); text-wrap: balance; }
  .sc-pp-dot { display: inline-block; vertical-align: middle; margin-inline-end: var(--sc-space-xs); width: var(--sc-space-xs); height: var(--sc-space-xs); border-radius: var(--sc-radius-pill); background: var(--sc-state-done); }

  /* Two columns up to 1119: strip or queue at the left, the work at the right, and the marks below both. */
  @media (max-width: 1119px) {
    .sc-pp-panes { grid-template-columns: calc(var(--sc-space-3xl) * 4 + var(--sc-space-lg)) minmax(0, 1fr); align-items: start; }
    .sc-pp-panes--redact { grid-template-columns: calc(var(--sc-space-3xl) * 2 + var(--sc-space-xs)) minmax(0, 1fr); }
    .sc-pp-panes--empty { grid-template-columns: minmax(0, 1fr); }
    .sc-pp-panes > :global(.sc-pane), .sc-pp-panes > :global(.sc-pp-marks) { overflow: visible; }
    .sc-pp-panes > :global(.sc-pane--queue) { align-self: stretch; }
    .sc-pp-panes > :global(.sc-pp-marks) { grid-column: 1 / -1; border-inline-start: 0; border-block-start: var(--sc-size-hairline) solid var(--sc-pane-border); }
  }
  @media (max-width: 719px) {
    .sc-pp-band { padding-inline: var(--sc-space-md); }
    .sc-pp-panes, .sc-pp-panes--redact { grid-template-columns: minmax(0, 1fr); }
    .sc-pp-panes > :global(.sc-pane--compare) { order: -1; }
    .sc-pp-panes > :global(.sc-pane--queue) { border-inline-end: 0; border-block-start: var(--sc-size-hairline) solid var(--sc-pane-border); }
    .sc-pp-panes > :global(.sc-pp-marks) { order: 2; }
    .sc-pp :global(.sc-pp-body) { padding-inline: var(--sc-space-md); }
    .sc-pp-span { grid-column: 1; }
  }
</style>
