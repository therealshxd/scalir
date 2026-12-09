// The embed bundle's entry (dist-embed/embed.js): the contract a scalir.org landing page calls.
// The page server-renders a shell, then imports /apps/image-optimiser/embed.js and calls
// mount(el, options), which replaces the shell with the tool. Everything the tool needs (its CSS,
// font, worker, codecs and sample photos) is served from the bundle's own base path.
import { mount as svelteMount, unmount } from 'svelte';
import EmbedTool from './tool/EmbedTool.svelte';
import { createSession, type Session } from './tool/session.svelte';
import { fullAppUrl, FULL_APP_URL } from './tool/start';
import { WorkerPool, defaultPoolSize } from './lib/workerPool';
import type { GoalId } from './core/goals';
import type { OutputFormat } from './core/types';

export type { GoalId, OutputFormat };

export interface MountOptions {
  goal?: GoalId; format?: OutputFormat;
  persist?: boolean;            // default false
  showFullApp?: boolean;        // default true
  anchor?: string;              // default 'tool'
  initialFiles?: File[];        // dropped on the server-rendered shell before the bundle loaded
  track?: (event: string, data?: Record<string, unknown>) => void; // default no-op
  fullAppUrl?: string;          // default FULL_APP_URL
}

export interface MountHandle { destroy(): void }

// Where the bundle is served from (its Vite base, with a trailing slash): samples/ lives here.
const ASSET_BASE = import.meta.env.BASE_URL;

/**
 * "Open full app": opens the full app in a new tab on the visitor's current goal and format.
 * This is the one seam for the with-files handover (a later task): it gets the session, so it
 * can see whether there are files to send.
 */
function openFullApp(session: Session, base: string): void {
  const url = fullAppUrl(base, {
    goal: session.opts.goal ?? undefined,
    format: session.opts.outputFormat,
  });
  window.open(url, '_blank', 'noopener');
}

// Style elements the tool adds to a document head: the shared tokens and tool CSS
// (#scalir-tool-styles) and each component's injected CSS (Svelte's #svelte-<hash>, added as
// components first render, so some only after mount). Every live mount in a document shares them,
// so the last destroy removes the ones that were not there before the first mount.
const live = new Map<Document, { count: number; before: Set<Element> }>();

const OURS = 'style#scalir-tool-styles, style[id^="svelte-"]';

function ourStyles(doc: Document): Element[] {
  return doc.head ? Array.from(doc.head.querySelectorAll(OURS)) : [];
}

export function mount(el: HTMLElement, options: MountOptions = {}): MountHandle {
  const {
    goal, format, persist = false, showFullApp = true, anchor = 'tool',
    initialFiles, track = () => {}, fullAppUrl: fullAppBase = FULL_APP_URL,
  } = options;

  const doc = el.ownerDocument;
  const entry = live.get(doc) ?? { count: 0, before: new Set(ourStyles(doc)) };
  live.set(doc, entry);
  entry.count++;

  const session = createSession({
    createPool: () => new WorkerPool(defaultPoolSize()),
    persist,
    start: { goal, format },
    track,
  });

  el.replaceChildren();
  const app = svelteMount(EmbedTool, {
    target: el,
    props: {
      session,
      showFullApp,
      assetBase: ASSET_BASE,
      anchor,
      fullAppBase,
      track,
      onOpenFullApp: () => openFullApp(session, fullAppBase),
    },
  });

  if (initialFiles?.length) void session.addFiles(initialFiles).catch(() => {});

  let destroyed = false;
  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      session.destroy();
      void unmount(app);
      if (--entry.count === 0) {
        for (const s of ourStyles(doc)) if (!entry.before.has(s)) s.remove();
        live.delete(doc);
      }
    },
  };
}
