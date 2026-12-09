// The standalone build's entry (dist-app: app.scalir.org, the self-host image and the desktop
// app). One session for the page, saved on this device, starting from the URL's goal and format.
import { mount } from 'svelte';
import AppStandalone from './AppStandalone.svelte';
import { initAnalytics, track } from './lib/analytics';
import { createSession, type Session } from './tool/session.svelte';
import { readStart } from './tool/start';
import { WorkerPool, defaultPoolSize } from './lib/workerPool';

initAnalytics();

const start = readStart(location.search);
const session = createSession({
  createPool: () => new WorkerPool(defaultPoolSize()),
  persist: true,
  start: { goal: start.goal, format: start.format },
  track,
});

/**
 * The one seam for the with-files handover from a landing page ("Open full app" with files,
 * `?handover=1&from=<origin>`): a later task receives the files and settings here and passes
 * them to session.importHandover. Until then the app starts empty on the URL's goal and format.
 */
function receiveHandover(_session: Session, _from: string): void {}

if (start.handoverFrom) receiveHandover(session, start.handoverFrom);

const app = mount(AppStandalone, {
  target: document.getElementById('app')!,
  props: { session, track },
});

export default app;
