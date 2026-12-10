import { adminFrom, fromThisSite } from '@/core/google/routes'
import { hasModule } from '@/core/modules'
import { answer } from '@/core/reviews/routes'
import { syncGoogleReviews, syncMessage } from '@/core/reviews/sync'

// POST /next/google-reviews/sync: the connection panel's "Refresh now". Admins only, from the
// admin's own page.
export async function POST(request: Request): Promise<Response> {
  if (!hasModule('reviews')) return new Response('Not found', { status: 404 })
  if (!fromThisSite(request)) return answer(false, 'Refused.', 403)
  if (!(await adminFrom(request))) return answer(false, 'Please log in.', 401)
  const result = await syncGoogleReviews()
  return answer(result.ok, syncMessage(result))
}
