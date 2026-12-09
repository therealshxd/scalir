// "Open full app" from the embed. With no files it opens the plain link (goal and format). With
// files it opens the full app with ?handover=1&from=<this page's origin> and, once that tab says
// it is ready, posts it the original files, the settings and the visitor's own presets
// (handover.ts checks both ends' origins). Tab to tab on this device: nothing goes over the network.
import { sendHandover } from './handover';
import { fullAppUrl } from './start';
import type { Session } from './session.svelte';

export type FullAppOutcome = 'link' | 'sent' | 'blocked' | 'timeout';

/**
 * Opens the full app in a new tab. Call it straight from the click (the new tab needs the
 * visitor's gesture). Resolves 'link' when there were no files, otherwise how the handover went:
 * 'blocked' (no tab) and 'timeout' (no ready within 10 s) leave the files here.
 */
export function openFullApp(session: Session, base: string): Promise<FullAppOutcome> {
  const start = { goal: session.opts.goal ?? undefined, format: session.opts.outputFormat };
  if (!session.queue.length) {
    window.open(fullAppUrl(base, start), '_blank', 'noopener');
    return Promise.resolve('link');
  }
  // Taken now, so the full app gets what the visitor saw when they clicked. The panel layout
  // (which groups are open) stays the full app's own.
  const { presetsOpen: _p, settingsOpen: _s, advancedOpen: _a, ...settings } = session.opts;
  const payload = {
    files: session.queue.map((q) => new File([q.bytes as Uint8Array<ArrayBuffer>], q.name)),
    settings,
    // Only the visitor's own, and only well-formed ones: the full app turns down the whole message
    // if any preset has no name (storage is shared with older builds).
    presets: session.customPresets.filter((p) => p?.origin === 'custom' && typeof p.name === 'string'),
  };
  // Not noopener: the full app needs window.opener to say it is ready and to get the files.
  return sendHandover({
    open: (url) => window.open(url, '_blank'),
    appUrl: fullAppUrl(base, start, { from: location.origin }),
    payload,
  });
}
