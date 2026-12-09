// The standalone build's entry (dist-app: app.scalir.org, the self-host image and the desktop
// app). One session for the page, saved on this device, starting from the URL's goal and format.
import { mount } from 'svelte';
import AppStandalone from './AppStandalone.svelte';
import { initAnalytics, initClickTracking, track } from './lib/analytics';
import { createSession, type Session } from './tool/session.svelte';
import { readStart, HANDOVER_ORIGINS } from './tool/start';
import { receiveHandover } from './tool/handover';
import { WorkerPool, defaultPoolSize } from './lib/workerPool';

// Host-gated like the old site: only the hosts listed in analytics.ts load Umami. The click
// delegate sends the events of `data-track` buttons (Download all, Save all to folder, the goals).
initAnalytics();
initClickTracking();

const start = readStart(location.search);
const session = createSession({
  createPool: () => new WorkerPool(defaultPoolSize()),
  persist: true,
  start: { goal: start.goal, format: start.format },
  track,
});

/**
 * The with-files handover from a landing page ("Open full app" with files opens
 * `?handover=1&from=<origin>`). Only an origin in HANDOVER_ORIGINS is answered: the app tells
 * that origin it is ready (via window.opener), then takes one handover message whose origin is
 * `from` and whose source is the opener (handover.ts), and imports its files, settings and presets.
 */
function receiveFromSite(session: Session, from: string): void {
  // Take the handover query out of the address, so a reload or a bookmark never asks again.
  const url = new URL(location.href);
  url.searchParams.delete('handover');
  url.searchParams.delete('from');
  history.replaceState(history.state, '', url);

  receiveHandover({
    opener: window.opener as Window | null,
    from,
    allowed: HANDOVER_ORIGINS,
    onData: (m) => {
      // Nothing more is needed from the site's tab.
      window.opener = null;
      void session.importHandover(m).catch(() => {});
    },
  });
}

if (start.handoverFrom) receiveFromSite(session, start.handoverFrom);

const app = mount(AppStandalone, {
  target: document.getElementById('app')!,
  props: { session, track },
});

export default app;
