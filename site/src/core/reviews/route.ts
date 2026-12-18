import { site } from '@/site.config'

import { getCachedGlobal } from '../cache'
import { getPlacesKey } from '../maps/maps'
import { hasModule, isModuleOn } from '../modules'
import { createRateLimit } from '../spam/rateLimit'
import { clientIp } from '../spam/spam'
import { getServerSideURL } from '../url'
import { googleLocale, placeIdOf, reviewsCard } from './data'
import { FIELDS, type GooglePlace, toPlaceReviews } from './place'

// PLACES_API_URL points it at a stand-in for local tests
const PLACES = process.env.PLACES_API_URL || 'https://places.googleapis.com/v1'

const DAY = 24 * 60 * 60_000
// Each look is one Google bills (1,000 a month free, then about $25 per 1,000, December 2026). No
// limit for the whole site, so every visitor sees the cards; one visitor is limited, so a script
// can't run up the bill: a visit takes one (./ask.ts), a page refresh another. In memory, so a
// restart starts the day again
const visitor = createRateLimit({ limit: 20, windowMs: DAY })

/**
 * From one of this site's own pages: the browser says so (Sec-Fetch-Site), or, for one that doesn't
 * send it (Safari before 16.4), the page's origin is this site's. Not a lock (a script can send
 * either), just no help to other sites; the per-visitor limit guards the bill
 */
const fromThisSite = (request: Request) => {
  const site = request.headers.get('sec-fetch-site')
  if (site) return site === 'same-origin'
  const origin = request.headers.get('origin')
  return Boolean(origin) && origin === new URL(getServerSideURL()).origin
}

const refuse = (error: string, status: number) =>
  Response.json({ error }, { headers: { 'Cache-Control': 'no-store' }, status })

/**
 * POST /next/place-reviews: the rating and reviews of the place in Site settings → Features → Google
 * reviews, asked of Google each time (its terms don't allow keeping them). Only from this site's own
 * pages; the place comes from the settings, never from the request.
 */
export async function placeReviews(request: Request): Promise<Response> {
  if (!fromThisSite(request)) return refuse('forbidden', 403)
  if (!hasModule('reviews')) return refuse('off', 404)
  const settings = await getCachedGlobal('site-settings')()
  if (!isModuleOn(settings, 'reviews')) return refuse('off', 404)
  const card = reviewsCard(settings)
  const placeId = placeIdOf(card)
  const key = placeId && (await getPlacesKey())
  if (!placeId || !key) return refuse('off', 404)
  if (!visitor(await clientIp())) return refuse('tooMany', 429)
  const res = await fetch(`${PLACES}/places/${encodeURIComponent(placeId)}?languageCode=${googleLocale(site.locale).language}`, {
    cache: 'no-store',
    headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': FIELDS },
    signal: AbortSignal.timeout(5_000),
  }).catch(() => null)
  if (!res?.ok) {
    // Never the key: only Google's status, e.g. 403 for a key not allowed the Places API (New)
    console.warn(`Google reviews: the Places API answered ${res?.status ?? 'nothing'}`)
    return refuse('failed', 502)
  }
  const found = toPlaceReviews((await res.json().catch(() => null)) as GooglePlace | null, {
    onlyFiveStars: card.show === 'fiveStars',
  })
  if (!found) return refuse('none', 502)
  return Response.json(found, { headers: { 'Cache-Control': 'no-store' } })
}
