import { hasModule } from '../modules'
import { createRateLimit } from '../spam/rateLimit'
import { allowRequest } from '../spam/spam'
import { getPlacesKey } from './maps'

// Every visitor together: about 100 addresses an hour looked up, at ten pauses each
const everyone = createRateLimit({ limit: 1000, windowMs: 60 * 60_000 })

/** A lookup session's id, made in the browser for each address being looked up. */
export const isSession = (value: unknown): value is string =>
  typeof value === 'string' && /^[\w-]{16,64}$/.test(value)

/** A two-letter country code, as Google's region codes take. */
export const isCountryCode = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Z]{2}$/.test(value)

/**
 * The server key, or the response to send instead: addresses are only looked up from this site's
 * own pages, within the rate limits, with Google Maps on and its lookup key saved. The key is
 * decrypted last, after the cheap checks.
 */
export async function lookupKey(request: Request): Promise<{ key: string } | { refuse: Response }> {
  if (!hasModule('maps')) return { refuse: new Response('Not found', { status: 404 }) }
  // Browsers say where a request comes from: only this site's own pages may use the lookup. A
  // request that doesn't say (a script, or a browser too old to) gets no suggestions
  if (request.headers.get('sec-fetch-site') !== 'same-origin') {
    return { refuse: new Response('Forbidden', { status: 403 }) }
  }
  // Each lookup is billed: a limit per visitor, and one for everyone together
  if (!(await allowRequest('addressLookup')) || !everyone('all')) {
    return { refuse: Response.json({ error: 'tooMany' }, { status: 429 }) }
  }
  const key = await getPlacesKey()
  if (!key) return { refuse: Response.json({ error: 'off' }, { status: 404 }) }
  return { key }
}
