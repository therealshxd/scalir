'use client'

// The browser side of ./endpoints.ts.

export type Methods = { app: boolean; email: boolean }
export type Settings = { app: boolean; email: boolean; emailWorks: boolean; required: boolean }

/** A started app set-up: the QR code's path and size, the key, and the otpauth:// link */
export type AppStart = { qr: { path: string; size: number }; secret: string; uri: string }
export type Using = 'app' | 'email' | 'recovery'

export type Status = {
  /** May reset another admin's two-factor (a full admin) */
  canReset?: boolean
  email: string
  methods: Methods
  recoveryLeft: number
  settings: Settings
  state: 'full' | 'setup' | 'verify'
}

/** Calls a two-factor endpoint; throws its message (with the HTTP `status`) when it refuses. */
export async function twoFactorCall<T = { ok: true }>(
  apiBase: string,
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${apiBase}/two-factor/${path}`, {
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'include',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      method: body === undefined ? 'GET' : 'POST',
    })
  } catch {
    throw new Error('Could not reach the website. Check your connection and try again.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw Object.assign(new Error(data?.message || 'Something went wrong. Please try again.'), {
      status: res.status,
    })
  }
  return data as T
}
