// For src/proxy.ts, which can't load Payload: it asks the site's own API for the "Show the coming
// soon page" switch and remembers the answer for a few seconds, one request at a time however busy
// the site. It asks the same API whether a login cookie belongs to a real admin login, for the
// editor preview.

const SWITCH_MS = 5_000
const LOGIN_MS = 30_000
const MAX_LOGINS = 500

let known: { at: number; show: boolean } | undefined
let pending: Promise<boolean> | undefined
const logins = new Map<string, { at: number; ok: boolean }>()

const ask = (url: string, headers?: HeadersInit) =>
  fetch(url, { cache: 'no-store', headers, signal: AbortSignal.timeout(2_000) })

/** The switch in the Coming soon global, read from the API at `origin` (this server). */
export async function comingSoonSwitch(origin: string): Promise<boolean> {
  if (known && Date.now() - known.at < SWITCH_MS) return known.show
  pending ??= readSwitch(origin).finally(() => {
    pending = undefined
  })
  return pending
}

async function readSwitch(origin: string) {
  try {
    const response = await ask(`${origin}/api/globals/coming-soon?depth=0`)
    if (!response.ok) throw new Error(`the API answered ${response.status}`)
    const { show } = (await response.json()) as { show?: boolean | null }
    known = { at: Date.now(), show: show !== false }
    return known.show
  } catch (error) {
    // Keep the last answer; with none yet (the server is still starting), stay hidden
    console.warn(`Coming soon switch: couldn't read it (${String(error)})`)
    return known?.show ?? true
  }
}

/**
 * Whether `token` (the payload-token cookie) is a current admin login, checked with Payload
 * (`/api/users/me`) rather than trusted, since anyone can set a cookie. Remembered for 30 seconds,
 * so logging out ends the preview within that time.
 */
export async function isLoggedIn(origin: string, token: string): Promise<boolean> {
  const seen = logins.get(token)
  if (seen && Date.now() - seen.at < LOGIN_MS) return seen.ok
  let ok = false
  try {
    const response = await ask(`${origin}/api/users/me`, { cookie: `payload-token=${token}` })
    ok = response.ok && Boolean(((await response.json()) as { user?: unknown }).user)
  } catch {
    // Can't tell: the coming soon page stays up
  }
  // A cookie-stuffing visitor can't grow the list without end
  if (logins.size >= MAX_LOGINS) logins.clear()
  logins.set(token, { at: Date.now(), ok })
  return ok
}

/** Tests only: forget the remembered answers. */
export const forgetComingSoonSwitch = () => {
  known = undefined
  logins.clear()
}
