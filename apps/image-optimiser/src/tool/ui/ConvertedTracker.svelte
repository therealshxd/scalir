<script lang="ts">
  // "You've converted 3.7 MB of images for free using Scalir!", where the old "0 bytes uploaded"
  // line was. Nothing shows until something has been converted. It is plain text, not a live
  // region: it changes once a batch has finished, and a screen reader is not told mid-batch. The
  // sign-up sentence exists only when the build has an address for it (see converted.svelte.ts).
  import { fmtConverted } from '../../lib/converted';
  import { converted, SIGNUP_IN_BUILD, SIGNUP_URL } from '../converted.svelte';

  const tally = converted();
  let amount = $derived(fmtConverted(tally.bytes));
</script>

<p class="sc-tracker" class:sc-tracker--signup={!!SIGNUP_URL}>
  {#if amount}
    <span class="sc-tracker-count">You've converted <strong class="sc-fig">{amount}</strong> of images for free using Scalir!</span>
    {#if SIGNUP_IN_BUILD && SIGNUP_URL}
      <span class="sc-tracker-signup">Want more stats? <a href={SIGNUP_URL} target="_blank" rel="noopener">Sign up for an account</a> and store your settings across devices!</span>
    {/if}
  {/if}
</p>

<style>
  .sc-tracker {
    margin: 0;
    color: var(--sc-text-muted);
    font-size: var(--sc-font-size-small);
    line-height: var(--sc-font-leading-compact);
    letter-spacing: var(--sc-font-tracking-small);
    text-wrap: pretty;
  }
  .sc-tracker-count, .sc-tracker-signup { display: block; }
  .sc-tracker-signup a { display: inline-flex; align-items: center; min-height: var(--sc-size-target-min); }
  .sc-tracker strong { color: var(--sc-text-primary); }
</style>
