// One notice at a time, and the newest wins: the session's own (ignored files, cancelled) or the
// component's (folder, samples, saving). Clearing one never hides the other's newer one. Call it
// while the component initialises.
import { untrack } from 'svelte';
import type { Session } from './session.svelte';

export type NoticeKind = 'info' | 'warn' | 'error';
export interface NoticeLink { href: string; text: string }
export interface NoticeAction { label: string; run: () => void }
export interface NoticeInput {
  text: string; kind: NoticeKind; link?: NoticeLink;
  /** Quiet buttons after the text ("Undo", "Make it smaller"). */
  actions?: NoticeAction[];
  /** Goes by itself after this many milliseconds. */
  ms?: number;
}
export interface Notice extends NoticeInput { from: 'session' | 'ui' }

export interface Notices {
  readonly current: Notice | null;
  /** Show a notice of the component's own, or clear the component's (null). */
  say(n: NoticeInput | null): void;
  /** Take the session's notice now (addFiles sets it before its first await). */
  takeSession(): void;
}

export function createNotices(session: Session): Notices {
  let notice = $state<Notice | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let seq = 0;

  function takeSession() {
    seq++;
    const t = session.notice;
    if (t) notice = { text: t, kind: 'warn', from: 'session' };
    else if (notice?.from === 'session') notice = null;
  }

  $effect(() => {
    void session.notice;
    untrack(takeSession);
  });

  function say(n: NoticeInput | null) {
    clearTimeout(timer);
    const mine = ++seq;
    if (n) {
      notice = { ...n, from: 'ui' };
      if (n.ms) timer = setTimeout(() => { if (seq === mine) notice = null; }, n.ms);
    } else if (notice?.from === 'ui') notice = null;
  }

  return { get current() { return notice; }, say, takeSession };
}
