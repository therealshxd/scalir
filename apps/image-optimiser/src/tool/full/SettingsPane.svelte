<script lang="ts">
  // The recipe's details: four groups, each folded to its current value as a sentence. Size starts
  // open; Format and quality, File names and My presets fold. (The purpose, "What are these images
  // for?", is not here: it sits above the work, in the full app's purpose band.) Every
  // change goes to the session, which saves it on this device and re-runs the queue.
  import { untrack } from 'svelte';
  import type { Session } from '../session.svelte';
  import type { UiOpts } from '../../lib/persist';
  import { QUALITY_FLOOR, qualityLevelOf, type QualityLevel } from '../../core/goals';
  import { NO_RESIZE, PRESETS, type Preset } from '../../core/presets';
  import { makeOutName, withSequenceNumber } from '../../core/naming';
  import { extForFmt, extOf } from '../../core/rules';
  import type { OutputFormat } from '../../core/types';
  import { presetEventValue } from '../presets';
  import FormatPicker from '../ui/FormatPicker.svelte';
  import SettingsGroup from './SettingsGroup.svelte';
  import NumberField from './NumberField.svelte';
  import ConvertedTracker from '../ui/ConvertedTracker.svelte';

  interface Props {
    session: Session;
    example: { name: string; outName?: string; index: number } | null;   // the selected file
    count: number;
    track: (event: string, data?: Record<string, unknown>) => void;
    onClose?: () => void;        // set when the pane is a sheet (phone): shows Done
  }
  let { session, example, count, track, onClose }: Props = $props();

  const uid = $props.id();
  const MB = 1024 * 1024;
  let opts = $derived(session.opts);

  const mb = (n: number) => String(Number(n.toFixed(2)));
  const FORMAT_LABEL: Record<OutputFormat, string> = { auto: 'Auto', jpeg: 'JPG', png: 'PNG', webp: 'WebP', avif: 'AVIF' };
  const LEVELS: readonly { id: QualityLevel; label: string }[] = [
    { id: 'good', label: 'Good' }, { id: 'better', label: 'Better' }, { id: 'best', label: 'Best' },
  ];
  const levelLabel = (l: QualityLevel) => LEVELS.find((x) => x.id === l)!.label;

  // ---- Size ----
  type Mode = 'longest' | 'width' | 'height' | 'percent' | 'keep';
  const MODES: readonly { id: Mode; label: string }[] = [
    { id: 'longest', label: 'Longest side' }, { id: 'width', label: 'Width' }, { id: 'height', label: 'Height' },
    { id: 'percent', label: 'Percent' }, { id: 'keep', label: 'Keep size' },
  ];
  let sizeOpen = $state(true);
  let mode = $derived<Mode>(opts.resizeMode === 'longest' && opts.maxDim >= NO_RESIZE ? 'keep' : opts.resizeMode);
  // The longest side to go back to after "Keep size".
  let lastLongest = untrack(() => (opts.maxDim < NO_RESIZE ? opts.maxDim : 1920));
  $effect(() => { if (opts.maxDim < NO_RESIZE) lastLongest = opts.maxDim; });

  function pickMode(m: Mode) {
    if (m === 'keep') session.update({ resizeMode: 'longest', maxDim: NO_RESIZE });
    else if (m === 'longest') session.update({ resizeMode: 'longest', maxDim: opts.maxDim >= NO_RESIZE ? lastLongest : opts.maxDim });
    else session.update({ resizeMode: m });
  }

  let sizeSummary = $derived.by(() => {
    const under = `under ${mb(opts.maxMB)} MB`;
    switch (mode) {
      case 'keep': return `Original size, ${under}`;
      case 'width': return `${opts.targetW} px wide, ${under}`;
      case 'height': return `${opts.targetH} px tall, ${under}`;
      case 'percent': return `${opts.percent}% of the original, ${under}`;
      default: return `Longest side ${opts.maxDim} px, ${under}`;
    }
  });

  // ---- Format and quality ----
  let formatOpen = $state(false);
  let level = $derived(qualityLevelOf(opts.qualityFloor));
  let formatSummary = $derived(`${FORMAT_LABEL[opts.outputFormat]}, never below ${levelLabel(level)}`);

  // ---- File names ----
  let namesOpen = $state(false);
  let exampleName = $derived.by(() => {
    const source = example?.name ?? 'my-photo.jpg';
    // Auto keeps each image's own best format: follow the selected file's real output.
    const ext = opts.outputFormat !== 'auto'
      ? extForFmt(opts.outputFormat)
      : example?.outName ? `.${extOf(example.outName)}` : null;
    const name = makeOutName(source, opts, ext);
    return opts.sequential ? withSequenceNumber(name, (example?.index ?? 0) + 1, Math.max(count, 1)) : name;
  });
  let sharedName = $derived(!!opts.rename.trim() && !opts.sequential && count > 1);

  function text(key: 'prefix' | 'rename' | 'suffix') {
    return (e: Event) => session.update({ [key]: (e.currentTarget as HTMLInputElement).value } as Partial<UiOpts>);
  }
  function check(key: 'lowercase' | 'slugify' | 'sequential') {
    return (e: Event) => session.update({ [key]: (e.currentTarget as HTMLInputElement).checked } as Partial<UiOpts>);
  }

  // ---- My presets ----
  let presetsOpen = $state(false);
  const BUILT_IN_NAME: Record<string, string> = {
    tiny: 'Tiny (WebP)', web: 'Web optimised', email: 'Email and sharing (JPG)',
    high: 'High quality', shrink: 'Smaller file, full size',
  };
  const builtIns = PRESETS.map((p) => ({ ...p, name: BUILT_IN_NAME[p.id] ?? p.name }));
  function presetLine(p: Preset): string {
    const size = p.opts.maxDim >= NO_RESIZE ? 'Full size' : `${p.opts.maxDim} px`;
    return `${size}, under ${mb(p.opts.maxBytes / MB)} MB, ${FORMAT_LABEL[p.opts.outputFormat]}`;
  }
  let saved = $derived(session.customPresets);
  let presetsSummary = $derived(saved.length === 0 ? 'None saved yet' : `${saved.length} saved`);

  let presetName = $state('');
  let nameError = $state('');
  let savedNote = $state('');
  function usePreset(p: Preset) {
    session.applyPreset(p);
    // A name the visitor typed is never sent: custom presets count as 'custom', as the old tool does.
    track('preset', { value: presetEventValue(p) });
  }
  function savePreset(e: SubmitEvent) {
    e.preventDefault();
    const n = presetName.trim();
    if (!n) { nameError = 'Type a name for these settings, then save.'; savedNote = ''; return; }
    session.savePreset(n, '');
    nameError = '';
    savedNote = `Saved ${n}. It is in your list above.`;
    presetName = '';
  }
  function deletePreset(p: Preset) {
    session.deletePreset(p.id);
    savedNote = `Deleted ${p.name}.`;
  }
</script>

<section class="sc-pane sc-pane--settings" aria-labelledby="{uid}-h">
  <div class="sc-pane-head">
    <h2 id="{uid}-h">Settings</h2>
    {#if onClose}
      <button type="button" class="sc-quiet" onclick={onClose}>Done</button>
    {:else}
      <span class="sc-small sc-muted">Saved on this device</span>
    {/if}
  </div>

  <div class="sc-groups">
    <SettingsGroup title="Size" summary={sizeSummary} bind:open={sizeOpen}>
      <div class="sc-pills" role="group" aria-label="Resize by">
        {#each MODES as m (m.id)}
          <button type="button" class="sc-pill sc-pill--sm" aria-pressed={mode === m.id} onclick={() => pickMode(m.id)}>{m.label}</button>
        {/each}
      </div>
      {#if mode === 'longest'}
        <NumberField before="Fit within" after="px on the longest side" value={opts.maxDim} min={1} unit="px" onChange={(n) => session.update({ maxDim: n })} />
      {:else if mode === 'width'}
        <NumberField before="Make them" after="px wide" value={opts.targetW} min={1} unit="px" onChange={(n) => session.update({ targetW: n })} />
      {:else if mode === 'height'}
        <NumberField before="Make them" after="px tall" value={opts.targetH} min={1} unit="px" onChange={(n) => session.update({ targetH: n })} />
      {:else if mode === 'percent'}
        <NumberField before="Scale to" after="% of the original size" value={opts.percent} min={1} max={100} unit="%" onChange={(n) => session.update({ percent: n })} />
      {:else}
        <p>Keep the original size. Only the file size comes down.</p>
      {/if}
      <NumberField before="Keep each file under" after="MB" value={opts.maxMB} min={0.1} step={0.1} decimal unit="MB" onChange={(n) => session.update({ maxMB: n })} />
    </SettingsGroup>

    <SettingsGroup title="Format and quality" summary={formatSummary} bind:open={formatOpen}>
      <FormatPicker value={opts.outputFormat} onPick={(f) => session.setFormat(f)} />
      <div class="sc-sentence">
        <span id="{uid}-floor">Never let quality drop below</span>
        <div class="sc-seg sc-seg--sm" role="group" aria-labelledby="{uid}-floor">
          {#each LEVELS as l (l.id)}
            <button type="button" aria-pressed={level === l.id} onclick={() => session.update({ qualityFloor: QUALITY_FLOOR[l.id] })}>{l.label}</button>
          {/each}
        </div>
      </div>
      <div class="sc-line">
        <label class="sc-check">
          <input type="checkbox" checked={opts.allowWebp} aria-describedby="{uid}-webp" onchange={(e) => session.update({ allowWebp: e.currentTarget.checked })} />
          Switch to WebP when it is clearly smaller
        </label>
        <p class="sc-hint" id="{uid}-webp">Only when Save as is Auto.</p>
      </div>
    </SettingsGroup>

    <SettingsGroup title="File names" summary={exampleName} bind:open={namesOpen}>
      <div class="sc-names">
        <label class="sc-field">
          <span>Start with</span>
          <input class="sc-input" type="text" autocomplete="off" spellcheck="false" maxlength="40" value={opts.prefix} placeholder="nothing" aria-describedby="{uid}-example" oninput={text('prefix')} />
        </label>
        <label class="sc-field">
          <span>New name</span>
          <input class="sc-input" type="text" autocomplete="off" spellcheck="false" maxlength="80" value={opts.rename} placeholder="keep the original" aria-describedby="{uid}-example" oninput={text('rename')} />
        </label>
        <label class="sc-field">
          <span>End with</span>
          <input class="sc-input" type="text" autocomplete="off" spellcheck="false" maxlength="40" value={opts.suffix} placeholder="nothing" aria-describedby="{uid}-example" oninput={text('suffix')} />
        </label>
      </div>
      <div class="sc-checks">
        <label class="sc-check"><input type="checkbox" checked={opts.lowercase} onchange={check('lowercase')} />Lower case</label>
        <label class="sc-check"><input type="checkbox" checked={opts.slugify} onchange={check('slugify')} />Web-safe names</label>
        <label class="sc-check"><input type="checkbox" checked={opts.sequential} onchange={check('sequential')} />Number them 1, 2, 3</label>
      </div>
      <p class="sc-example" id="{uid}-example">For example <b>{exampleName}</b></p>
      {#if sharedName}
        <p class="sc-hint">With a new name, turn on Number them, or every file gets the same name.</p>
      {/if}
    </SettingsGroup>

    <SettingsGroup title="My presets" summary={presetsSummary} bind:open={presetsOpen}>
      {#if saved.length}
        <ul class="sc-presets" aria-label="Saved presets">
          {#each saved as p (p.id)}
            <li class="sc-preset">
              <span class="sc-preset-text"><b>{p.name}</b><span class="sc-small sc-muted">{presetLine(p)}</span></span>
              <span class="sc-preset-actions">
                <button type="button" class="sc-quiet" onclick={() => usePreset(p)}>Use<span class="sc-vh">{" "}{p.name}</span></button>
                <button type="button" class="sc-quiet sc-quiet--muted" onclick={() => deletePreset(p)}>Delete<span class="sc-vh">{" "}{p.name}</span></button>
              </span>
            </li>
          {/each}
        </ul>
      {/if}

      <form class="sc-save" onsubmit={savePreset} novalidate>
        <label class="sc-field">
          <span>Preset name</span>
          <input
            class="sc-input"
            type="text" autocomplete="off" maxlength="40"
            bind:value={presetName}
            placeholder="Shop products"
            aria-invalid={nameError ? 'true' : undefined}
            aria-describedby={nameError ? `${uid}-perr` : undefined}
          />
        </label>
        {#if nameError}<p class="sc-field-error" id="{uid}-perr">{nameError}</p>{/if}
        <button type="submit" class="sc-btn sc-btn--secondary">Save these settings</button>
        <p class="sc-small sc-muted" role="status">{savedNote}</p>
      </form>

      <h4 class="sc-sub">Built in</h4>
      <ul class="sc-presets" aria-label="Built-in presets">
        {#each builtIns as p (p.id)}
          <li class="sc-preset">
            <span class="sc-preset-text"><b>{p.name}</b><span class="sc-small sc-muted">{presetLine(p)}</span></span>
            <span class="sc-preset-actions">
              <button type="button" class="sc-quiet" onclick={() => usePreset(p)}>Use<span class="sc-vh">{" "}{p.name}</span></button>
            </span>
          </li>
        {/each}
      </ul>
    </SettingsGroup>
  </div>
  <!-- The converted tally closes the column. In the phone's sheet it is left out (it sits under the page). -->
  {#if !onClose}
    <div class="sc-pane-foot"><ConvertedTracker /></div>
  {/if}
</section>

<style>
  .sc-pane-foot { padding: var(--sc-space-md); }
  .sc-groups { padding-inline: var(--sc-space-md); }

  .sc-pills { display: flex; flex-wrap: wrap; gap: var(--sc-space-xs); }
  @media (pointer: fine) {
    .sc-pills .sc-pill--sm { min-height: var(--sc-size-control-sm); padding-inline: var(--sc-space-sm); font-size: var(--sc-font-size-small); }
    .sc-sentence .sc-seg--sm > button { min-height: calc(var(--sc-size-control-sm) - 2 * var(--sc-size-hairline)); }
  }

  .sc-line { display: grid; gap: var(--sc-space-2xs); }
  .sc-sentence { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sc-space-xs); }
  .sc-hint { color: var(--sc-text-muted); font-size: var(--sc-font-size-small); line-height: var(--sc-font-leading-compact); padding-inline-start: calc(var(--sc-space-lg) + var(--sc-space-xs)); }

  .sc-check {
    display: flex; align-items: center; gap: var(--sc-space-sm);
    min-height: var(--sc-size-control-md);
  }
  .sc-check input {
    width: calc(var(--sc-space-lg) - var(--sc-space-2xs)); height: calc(var(--sc-space-lg) - var(--sc-space-2xs));
    margin: 0 var(--sc-space-2xs) 0 0; flex: none;
    accent-color: var(--sc-action-primary);
  }
  .sc-checks { display: grid; }

  .sc-names { display: grid; gap: var(--sc-space-sm); }
  .sc-field { display: grid; grid-template-columns: calc(var(--sc-space-3xl) + var(--sc-space-lg)) minmax(0, 1fr); align-items: center; gap: var(--sc-space-sm); }
  .sc-save .sc-field { grid-template-columns: minmax(0, 1fr); gap: var(--sc-space-2xs); }
  .sc-save .sc-field > span { font-weight: var(--sc-font-weight-semibold); }
  .sc-input {
    width: 100%; min-height: var(--sc-input-height);
    padding: 0 var(--sc-space-sm);
    border-radius: var(--sc-input-radius);
    background: var(--sc-input-bg);
    border: var(--sc-size-hairline) solid var(--sc-input-border);
    color: var(--sc-input-text);
  }
  .sc-input::placeholder { color: var(--sc-text-muted); opacity: 1; }
  .sc-input[aria-invalid='true'] { border-color: var(--sc-input-border-error); }
  .sc-field-error { color: var(--sc-text-error); }
  .sc-example { color: var(--sc-text-muted); overflow-wrap: anywhere; }
  .sc-example b { color: var(--sc-text-primary); font-weight: var(--sc-font-weight-semibold); }

  .sc-presets { list-style: none; margin: 0; padding: 0; }
  .sc-preset {
    display: flex; align-items: center; justify-content: space-between; gap: var(--sc-space-sm);
    padding-block: var(--sc-space-xs);
    border-block-start: var(--sc-size-hairline) solid var(--sc-border-subtle);
  }
  .sc-preset:first-child { border-block-start: 0; }
  .sc-preset-text { display: grid; min-width: 0; }
  .sc-preset-text b { font-weight: var(--sc-font-weight-semibold); overflow-wrap: anywhere; }
  .sc-preset-actions { display: flex; flex: none; gap: var(--sc-space-xs); }
  .sc-preset-actions .sc-quiet--muted { color: var(--sc-text-muted); }
  .sc-preset-actions .sc-quiet--muted:hover { color: var(--sc-text-primary); }
  .sc-save { display: grid; gap: var(--sc-space-sm); justify-items: start; }
  .sc-save .sc-field { width: 100%; }
  .sc-sub {
    margin: var(--sc-space-xs) 0 0;
    font-size: var(--sc-font-size-small); font-weight: var(--sc-font-weight-semibold);
    color: var(--sc-text-muted); letter-spacing: var(--sc-font-tracking-small);
  }
</style>
