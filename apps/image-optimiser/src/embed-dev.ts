// Mounts the embed on embed-dev.html with a real session, for `npm run dev:embed` checks
// (http://localhost:5173/apps/image-optimiser/embed-dev.html). Not part of any build. Query string: ?goal=email&format=jpeg to start elsewhere, ?fullapp=0 to hide the link.
import { mount } from 'svelte';
import EmbedTool from './tool/EmbedTool.svelte';
import { createSession } from './tool/session.svelte';
import { readStart, FULL_APP_URL } from './tool/start';
import { openFullApp } from './tool/fullapp';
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
    assetBase: import.meta.env.BASE_URL, // samples/ is served from here (vite.config.embed.ts)
    track,
    onOpenFullApp: () => openFullApp(session, FULL_APP_URL),
  },
});
