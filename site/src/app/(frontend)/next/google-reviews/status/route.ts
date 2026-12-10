import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { adminFrom } from '@/core/google/routes'
import { hasModule } from '@/core/modules'
import { REVIEWS } from '@/core/reviews/constants'
import { redirectUri } from '@/core/reviews/routes'
import { clientOf, readConnection, revealedReviewsCard } from '@/core/reviews/sync'

// GET /next/google-reviews/status: what the connection panel shows (the account, the business
// profiles to choose from, the last refresh and what it found). Nothing secret. Admins only.
export async function GET(request: Request): Promise<Response> {
  if (!hasModule('reviews')) return new Response('Not found', { status: 404 })
  if (!(await adminFrom(request))) {
    return Response.json({ ok: false, message: 'Please log in.' }, { status: 401 })
  }
  const [card, connection] = await Promise.all([revealedReviewsCard(), readConnection()])
  const payload = await getPayload({ config: configPromise })
  const [stored, shown] = await Promise.all([
    payload.count({ collection: REVIEWS }),
    payload.count({ collection: REVIEWS, where: { show: { equals: true } } }),
  ])
  return Response.json(
    {
      ok: true,
      hasClient: !!clientOf(card),
      redirectUri: redirectUri(),
      account: connection.account ?? null,
      readable: !!connection.refreshToken,
      profiles: (connection.locations ?? []).map(({ name, title }) => ({ name, title })),
      profile: connection.location ?? null,
      profileTitle: connection.locationTitle ?? null,
      averageRating: connection.averageRating ?? null,
      totalReviewCount: connection.totalReviewCount ?? null,
      syncedAt: connection.syncedAt ?? null,
      checkedAt: connection.checkedAt ?? null,
      error: connection.error ?? null,
      stored: stored.totalDocs,
      shown: shown.totalDocs,
    },
    { headers: { 'cache-control': 'no-store' } },
  )
}
