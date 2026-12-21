// The "you've converted N of images" tally: the total original size of the images this browser has
// converted, kept on the device in localStorage and nowhere else. It is never sent to analytics or
// handed to another page. Same pattern as persist.ts: guarded access (private mode, blocked or full
// storage degrade to no tally, never an error), one versioned key, bad data ignored.
const KEY = 'scalir:converted:v1';

function store(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/** The stored total in bytes; 0 when there is none, it is unreadable or not a sane number. */
export function readConverted(): number {
  const s = store();
  if (!s) return 0;
  try {
    const raw = s.getItem(KEY);
    if (!raw) return 0;
    const v = (JSON.parse(raw) as { bytes?: unknown } | null)?.bytes;
    return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
  } catch {
    return 0;
  }
}

// Read, add and write in one synchronous step, so two tabs cannot write over each other's
// addition (each starts from what is stored at that moment). Browsers that have Web Locks also
// take a lock around it, which keeps the step whole across tabs.
function addNow(n: number): number {
  const total = readConverted() + n;
  const s = store();
  if (s) {
    try { s.setItem(KEY, JSON.stringify({ v: 1, bytes: total })); } catch { /* storage full or blocked */ }
  }
  return total;
}

/** Adds `bytes` to the stored total and returns the new total. Anything not a positive number adds nothing. */
export async function addConverted(bytes: number): Promise<number> {
  const n = Number.isFinite(bytes) && bytes > 0 ? Math.floor(bytes) : 0;
  if (n === 0) return readConverted();
  const locks = (globalThis as { navigator?: { locks?: { request<T>(name: string, cb: () => T): Promise<T> } } }).navigator?.locks;
  if (locks) {
    try { return await locks.request('scalir-converted', () => addNow(n)); } catch { /* fall through */ }
  }
  return addNow(n);
}

/** Calls `fn` when another tab changes the tally. Returns the unsubscribe. */
export function onConvertedChange(fn: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const h = (e: StorageEvent) => { if (e.key === KEY || e.key === null) fn(); };
  window.addEventListener('storage', h);
  return () => window.removeEventListener('storage', h);
}

const MB = 1024 * 1024;
const GB = 1024 * MB;

/** A friendly size for the sentence: MB first ("3.7 MB", "412 MB"), then GB ("1.25 GB"). '' for none. */
export function fmtConverted(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < GB) {
    const mb = bytes / MB;
    if (mb < 0.1) return '0.1 MB';
    return mb < 10 ? `${mb.toFixed(1)} MB` : `${Math.round(mb)} MB`;
  }
  const gb = bytes / GB;
  return gb < 10 ? `${gb.toFixed(2)} GB` : gb < 100 ? `${gb.toFixed(1)} GB` : `${Math.round(gb)} GB`;
}

/**
 * Where the sign-up sentence's link goes, or null for "do not show it". Accounts do not exist yet,
 * so the address is a build-time setting (VITE_SIGNUP_URL) that is empty unless the official build
 * sets it; the desktop app never shows it, whatever the build says. Only http(s) addresses count.
 */
export function signupLink(raw: string | undefined, tauri: boolean): string | null {
  if (tauri) return null;
  const t = (raw ?? '').trim();
  if (!t) return null;
  try {
    const u = new URL(t);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}
