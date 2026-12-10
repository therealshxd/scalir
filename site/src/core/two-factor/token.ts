import crypto from 'crypto'
import type { Payload } from 'payload'
import { parseCookies } from 'payload/shared'

/** The log-in a request's admin cookie belongs to. */
export type LoginToken = { exp: number; sid: string; userId: number | string }

const json = (part: string) => {
  try {
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<string, unknown>
  } catch {
    return null
  }
}

/** The session id inside a token Payload has just signed (its own, so not checked again). */
export const sidOf = (token: string) => {
  const sid = json(token.split('.')[1] ?? '')?.sid
  return typeof sid === 'string' ? sid : null
}

const cookieToken = (payload: Payload, headers: Headers) =>
  parseCookies(headers).get(`${payload.config.cookiePrefix}-token`) ?? null

/**
 * The admin log-in in the request's cookie, when Payload signed it (HS256 with the site's secret),
 * it hasn't expired and it is an admin's (`collection`). Unlike Payload's own check this doesn't
 * need the session to be live, which is how it finds a log-in still waiting for its code.
 */
export function readLoginToken(
  payload: Payload,
  headers: Headers,
  adminSlug: string,
  now = Date.now(),
): LoginToken | null {
  const token = cookieToken(payload, headers)
  const [head, body, signature] = token?.split('.') ?? []
  if (!head || !body || !signature) return null
  if (json(head)?.alg !== 'HS256') return null

  const expected = crypto
    .createHmac('sha256', Buffer.from(payload.secret, 'utf8'))
    .update(`${head}.${body}`)
    .digest()
  const given = Buffer.from(signature, 'base64url')
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null

  const claims = json(body)
  const { collection, exp, id, sid } = claims ?? {}
  if (collection !== adminSlug || typeof sid !== 'string' || typeof exp !== 'number') return null
  if (exp * 1000 <= now) return null
  if (typeof id !== 'number' && typeof id !== 'string') return null
  return { exp, sid, userId: id }
}

/**
 * Sent by this site's own pages as JSON: another site's page can't send JSON here with the admin's
 * cookie without a CORS check, which these endpoints never pass.
 */
export function fromThisSite(headers: Headers) {
  if (!headers.get('content-type')?.toLowerCase().startsWith('application/json')) return false
  const origin = headers.get('origin')
  if (!origin) return true
  const host = headers.get('x-forwarded-host') ?? headers.get('host')
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}
