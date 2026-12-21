// The standalone build's entry (dist-app: app.scalir.org, the self-host image and the desktop
// app). One session for the page, saved on this device, starting from the URL's goal and format.
import { mount } from 'svelte';
import AppStandalone from './AppStandalone.svelte';
import { initAnalytics, initClickTracking, track } from './lib/analytics';
import { createSession } from './tool/session.svelte';
import { readStart, HANDOVER_ORIGINS } from './tool/start';
import { receiveFromOpener } from './tool/handover';
import { WorkerPool, defaultPoolSize } from './lib/workerPool';
import { converted } from './tool/converted.svelte';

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
  onConverted: converted().add,
});

/**
 * The with-files handover from a landing page ("Launch full app" with files opens
 * `?handover=1&from=<origin>`). Only an origin in HANDOVER_ORIGINS is answered: the app tells
 * that origin it is ready (via window.opener), then takes one handover message whose origin is
 * `from` and whose source is the opener (handover.ts), and imports its files, settings and presets.
 * The opener is let go at once when there is no handover to take, else after the message or 15 s.
 */
if (start.handoverFrom) {
  // Take the handover query out of the address, so a reload or a bookmark never asks again.
  const url = new URL(location.href);
  url.searchParams.delete('handover');
  url.searchParams.delete('from');
  history.replaceState(history.state, '', url);
}

receiveFromOpener({
  win: window,
  from: start.handoverFrom,
  allowed: HANDOVER_ORIGINS,
  onData: (m) => void session.importHandover(m).catch(() => {}),
});

const app = mount(AppStandalone, {
  target: document.getElementById('app')!,
  props: { session, track },
});

export default app;
