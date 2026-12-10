import configPromise from '@payload-config'
import { timingSafeEqual } from 'crypto'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { isAdmin } from '../access'
import { getServerSideURL } from '../url'

// What the admin's "Connect with Google" routes (/next/google-…) share: who's asking, where Google
// comes back to, and the sign-in's state cookie. Server only.

/** The logged-in admin, or null (a log-in still waiting for its two-factor code isn't one) */
export async function adminFrom(request: Request) {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: request.headers })
  return isAdmin(user) ? user : null
}

const siteHost = () => new URL(getServerSideURL()).host

/**
 * The admin is on another address for the site (www, or the server's own): the sign-in must start
 * on the site's own address, where Google comes back to and the state cookie must be
 */
export const onOtherHost = (request: Request) => {
  const host = request.headers.get('host')
  return !!host && host !== siteHost()
}

/**
 * A change made from the admin's own page: JSON, from this site (its address, or the one the admin
 * is on). Without `csrf` set, Payload accepts the admin cookie from any same-site page (LESSONS →
 * Payload gotchas)
 */
export const fromThisSite = (request: Request) => {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return false
  try {
    const origin = new URL(request.headers.get('origin') ?? '').host
    return origin === siteHost() || origin === request.headers.get('host')
  } catch {
    return false
  }
}

/** The state cookie: kept for 10 minutes, sent back on Google's top-level redirect (lax) */
export const stateCookie = (path: string) => ({
  httpOnly: true,
  maxAge: 600,
  path,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
})

/** Whether Google sent back the state this browser left with (compared in constant time) */
export const stateMatches = (request: NextRequest, cookie: string) => {
  const sent = Buffer.from(new URL(request.url).searchParams.get('state') ?? '')
  const kept = Buffer.from(request.cookies.get(cookie)?.value ?? '')
  return kept.length > 0 && sent.length === kept.length && timingSafeEqual(sent, kept)
}
