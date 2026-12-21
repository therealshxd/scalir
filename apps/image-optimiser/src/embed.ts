// The embed bundle's entry (dist-embed/embed.js): the contract a scalir.org landing page calls.
// The page server-renders a shell, then imports /apps/image-optimiser/embed.js and calls
// mount(el, options), which replaces the shell with the tool. Everything the tool needs (its CSS,
// font, worker, codecs and sample photos) is served from the bundle's own base path.
import { mount as svelteMount, unmount } from 'svelte';
import EmbedTool from './tool/EmbedTool.svelte';
import { createSession } from './tool/session.svelte';
import { FULL_APP_URL } from './tool/start';
import { openFullApp } from './tool/fullapp';
import { WorkerPool, defaultPoolSize } from './lib/workerPool';
import { converted } from './tool/converted.svelte';
import type { GoalId } from './core/goals';
import type { OutputFormat } from './core/types';

export type { GoalId, OutputFormat };

// Every field is optional, and null counts as absent (Payload sends null for an empty optional
// field): each one falls back to its default. persist and showFullApp take only true or false;
// any other value is treated as absent.
export interface MountOptions {
  goal?: GoalId | null; format?: OutputFormat | null;
  persist?: boolean | null;     // default false
  showFullApp?: boolean | null; // default true
  anchor?: string | null;       // default 'tool'
  initialFiles?: File[] | null; // dropped on the server-rendered shell before the bundle loaded
  track?: ((event: string, data?: Record<string, unknown>) => void) | null; // default no-op
  settings?: { maxDim?: number | null; maxMB?: number | null; qualityFloor?: number | null } | null; // page presets; null or invalid values ignored
  fullAppUrl?: string | null;   // default FULL_APP_URL; anything but an absolute http(s) URL is ignored
}

export interface MountHandle { destroy(): void }

// Where the bundle is served from (its Vite base, with a trailing slash): samples/ lives here.
const ASSET_BASE = import.meta.env.BASE_URL;

// The full app's address from the page, if it is an absolute http(s) URL. Anything else (a
// relative path, a bare host name, javascript:) is ignored, so a bad CMS value never breaks render.
function httpUrl(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  try {
    const u = new URL(v.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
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

/**
 * Mounts the tool in `el`, replacing its children (the server-rendered shell). Every option may be
 * left out or null. `track` is called for each analytics event; if it throws, the tool carries on.
 *
 * destroy() unmounts the tool and, when it is the last mount in the document, removes every style
 * tag the tool added while mounted: #scalir-tool-styles and each `style[id^="svelte-"]` that was
 * not there before the first mount. A host page running its own Svelte app (which adds
 * `style[id^="svelte-"]` tags too) could lose the styles its components added in that time.
 */
export function mount(el: HTMLElement, options: MountOptions = {}): MountHandle {
  const o: MountOptions = options ?? {};
  // Only a real boolean counts: a CMS string such as "false", or 0 or 1, takes the default.
  const persist = typeof o.persist === 'boolean' ? o.persist : false;
  const showFullApp = typeof o.showFullApp === 'boolean' ? o.showFullApp : true;
  const anchor = (typeof o.anchor === 'string' && o.anchor.trim()) || 'tool';
  const initialFiles = Array.isArray(o.initialFiles) ? o.initialFiles : [];
  const fullAppBase = httpUrl(o.fullAppUrl) ?? FULL_APP_URL;
  const hostTrack = typeof o.track === 'function' ? o.track : null;
  // The host's analytics must never break the tool: a throwing track is ignored.
  const track = (event: string, data?: Record<string, unknown>) => {
    try {
      hostTrack?.(event, data);
    } catch {
      // ignored
    }
  };

  const doc = el.ownerDocument;
  const entry = live.get(doc) ?? { count: 0, before: new Set(ourStyles(doc)) };
  live.set(doc, entry);
  entry.count++;

  const session = createSession({
    createPool: () => new WorkerPool(defaultPoolSize()),
    persist,
    start: {
      goal: o.goal ?? undefined,
      format: o.format ?? undefined,
      settings: o.settings && typeof o.settings === 'object' ? o.settings : undefined,
    },
    track,
    onConverted: converted().add,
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

  if (initialFiles.length) void session.addFiles(initialFiles).catch(() => {});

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
