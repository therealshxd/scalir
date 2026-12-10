import { adminFrom, fromThisSite } from '@/core/google/routes'
import { hasModule } from '@/core/modules'
import { answer } from '@/core/reviews/routes'
import { chooseProfile, readConnection, syncGoogleReviews, syncMessage } from '@/core/reviews/sync'

// POST /next/google-reviews/profile { profile }: chooses which of the account's business profiles
// the site shows reviews from (one the connected account manages), then brings its reviews in.
// Admins only, from the admin's own page.
export async function POST(request: Request): Promise<Response> {
  if (!hasModule('reviews')) return new Response('Not found', { status: 404 })
  if (!fromThisSite(request)) return answer(false, 'Refused.', 403)
  if (!(await adminFrom(request))) return answer(false, 'Please log in.', 401)

  const body = (await request.json().catch(() => ({}))) as { profile?: unknown }
  const connection = await readConnection()
  const chosen = (connection.locations ?? []).find((l) => l.name === body.profile)
  if (!chosen) return answer(false, 'Choose one of the business profiles listed.', 400)

  await chooseProfile(chosen)
  const result = await syncGoogleReviews()
  return answer(result.ok, syncMessage(result))
}
