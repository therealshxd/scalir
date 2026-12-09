// Mounts the embed on embed-dev.html with a real session, for `npm run dev` checks. Not part of
// any build. Query string: ?goal=email&format=jpeg to start elsewhere, ?fullapp=0 to hide the link.
import { mount } from 'svelte';
import EmbedTool from './tool/EmbedTool.svelte';
import { createSession } from './tool/session.svelte';
import { readStart, fullAppUrl, FULL_APP_URL } from './tool/start';
import { WorkerPool, defaultPoolSize } from './lib/workerPool';

const q = new URLSearchParams(location.search);
const track = (event: string, data?: Record<string, unknown>) => console.info('[track]', event, data ?? '');

const session = createSession({
  createPool: () => new WorkerPool(defaultPoolSize()),
  persist: false,
  start: readStart(location.search),
  track,
});

mount(EmbedTool, {
  target: document.getElementById('embed')!,
  props: {
    session,
    showFullApp: q.get('fullapp') !== '0',
    assetBase: '/',
    track,
    // The real wiring (handover with files) comes later; here it opens the plain link.
    onOpenFullApp: () => {
      const url = fullAppUrl(FULL_APP_URL, {
        goal: session.opts.goal ?? undefined,
        format: session.opts.outputFormat,
      });
      window.open(url, '_blank', 'noopener');
    },
  },
});
