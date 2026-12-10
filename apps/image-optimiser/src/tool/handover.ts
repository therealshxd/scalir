import type { Preset } from '../core/presets';
import type { UiOpts } from '../lib/persist';

export const HANDOVER_V = 1;

export type ReadyMessage = { type: 'scalir:ready'; v: 1 };
export type HandoverMessage = {
  type: 'scalir:handover';
  v: 1;
  files: File[];
  settings: Partial<UiOpts>;
  presets: Preset[];
};

export function isAllowedOrigin(origin: string, allowed: readonly string[]): boolean {
  // Exact string equality against each allowed origin (never a substring or prefix match).
  return allowed.some((a) => a === origin);
}

function isObj(d: unknown): d is Record<string, unknown> {
  return typeof d === 'object' && d !== null;
}

export function isReadyMessage(d: unknown): d is ReadyMessage {
  return isObj(d) && d.type === 'scalir:ready' && d.v === HANDOVER_V;
}

export function isHandoverMessage(d: unknown): d is HandoverMessage {
  return (
    isObj(d) &&
    d.type === 'scalir:handover' &&
    d.v === HANDOVER_V &&
    Array.isArray(d.files) &&
    d.files.every((f) => f instanceof File) &&
    isObj(d.settings) &&
    !Array.isArray(d.settings) &&
    Array.isArray(d.presets) &&
    d.presets.every((p) => isObj(p) && typeof p.name === 'string')
  );
}

export function mergePresets(existing: Preset[], incoming: Preset[]): Preset[] {
  const key = (p: Preset) => p.name.trim().toLowerCase();
  const names = new Set(existing.map(key));
  const ids = new Set(existing.map((p) => p.id));
  const out = [...existing];
  for (const p of incoming) {
    if (typeof p?.name !== 'string' || p.origin !== 'custom') continue;
    if (names.has(key(p)) || ids.has(p.id)) continue;
    names.add(key(p));
    ids.add(p.id);
    out.push(p);
  }
  return out;
}

export function sendHandover(opts: {
  open: (url: string) => Window | null;
  appUrl: string;
  payload: Omit<HandoverMessage, 'type' | 'v'>;
  timeoutMs?: number;
}): Promise<'sent' | 'blocked' | 'timeout'> {
  const appOrigin = new URL(opts.appUrl).origin;
  const win = opts.open(opts.appUrl);
  if (!win) return Promise.resolve('blocked');
  return new Promise((resolve) => {
    const finish = (r: 'sent' | 'timeout') => {
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      resolve(r);
    };
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== appOrigin || e.source !== win || !isReadyMessage(e.data)) return;
      const msg: HandoverMessage = { type: 'scalir:handover', v: HANDOVER_V, ...opts.payload };
      win.postMessage(msg, appOrigin);
      finish('sent');
    };
    const timer = setTimeout(() => finish('timeout'), opts.timeoutMs ?? 10000);
    window.addEventListener('message', onMessage);
  });
}

/** Where message events arrive: the window, or a stand-in in tests. */
export interface MessageTarget {
  addEventListener(type: 'message', listener: (e: MessageEvent) => void): void;
  removeEventListener(type: 'message', listener: (e: MessageEvent) => void): void;
}

export function receiveHandover(opts: {
  opener: Window | null;
  from: string;
  allowed: readonly string[];
  onData: (m: HandoverMessage) => void;
  target?: MessageTarget;                  // where messages arrive; default window
}): () => void {
  const { opener, from, allowed, onData } = opts;
  if (!opener || !isAllowedOrigin(from, allowed)) return () => {};
  const target: MessageTarget = opts.target ?? (window as unknown as MessageTarget);
  const stop = () => target.removeEventListener('message', onMessage);
  const onMessage = (e: MessageEvent) => {
    if (e.origin !== from || e.source !== opener || !isHandoverMessage(e.data)) return;
    stop();
    onData(e.data);
  };
  target.addEventListener('message', onMessage);
  const ready: ReadyMessage = { type: 'scalir:ready', v: HANDOVER_V };
  opener.postMessage(ready, from);
  return stop;
}

/** How long the full app waits for the site's tab to hand files over. */
export const RECEIVE_TIMEOUT_MS = 15_000;

/**
 * The full app's side (main-app.ts). The link to the tab that opened it is kept only as long as it
 * is needed: let go at once when the address carries no handover or its `from` is not allowed,
 * and otherwise when the one handover message arrives or after RECEIVE_TIMEOUT_MS without one
 * (then it stops listening too).
 */
export function receiveFromOpener(opts: {
  win: MessageTarget & { opener: Window | null };
  from: string | undefined;
  allowed: readonly string[];
  onData: (m: HandoverMessage) => void;
  timeoutMs?: number;
}): () => void {
  const { win, from, allowed, onData } = opts;
  const letGo = () => { win.opener = null; };
  if (!from || !isAllowedOrigin(from, allowed) || !win.opener) {
    letGo();
    return () => {};
  }
  const stop = receiveHandover({
    opener: win.opener,
    from,
    allowed,
    target: win,
    onData: (m) => {
      clearTimeout(timer);
      letGo();
      onData(m);
    },
  });
  const timer = setTimeout(() => { stop(); letGo(); }, opts.timeoutMs ?? RECEIVE_TIMEOUT_MS);
  return () => { clearTimeout(timer); stop(); };
}
