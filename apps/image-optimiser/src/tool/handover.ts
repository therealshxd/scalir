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
  return allowed.includes(origin);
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

export function receiveHandover(opts: {
  opener: Window | null;
  from: string;
  allowed: readonly string[];
  onData: (m: HandoverMessage) => void;
}): () => void {
  const { opener, from, allowed, onData } = opts;
  if (!opener || !isAllowedOrigin(from, allowed)) return () => {};
  const stop = () => window.removeEventListener('message', onMessage);
  const onMessage = (e: MessageEvent) => {
    if (e.origin !== from || e.source !== opener || !isHandoverMessage(e.data)) return;
    stop();
    onData(e.data);
  };
  window.addEventListener('message', onMessage);
  const ready: ReadyMessage = { type: 'scalir:ready', v: HANDOVER_V };
  opener.postMessage(ready, from);
  return stop;
}
