import { adminFrom, fromThisSite } from '@/core/google/routes'
import { hasModule } from '@/core/modules'
import { answer } from '@/core/reviews/routes'
import { disconnectGoogleReviews } from '@/core/reviews/sync'

// POST /next/google-reviews/disconnect: forgets the connection (without revoking it at Google, which
// would cut off other sites signed in with the same account) and deletes the copied reviews. Admins
// only, from the admin’s own page.
export async function POST(request: Request): Promise<Response> {
  if (!hasModule('reviews')) return new Response('Not found', { status: 404 })
  if (!fromThisSite(request)) return answer(false, 'Refused.', 403)
  if (!(await adminFrom(request))) return answer(false, 'Please log in.', 401)
  await disconnectGoogleReviews()
  return answer(
    true,
    'Disconnected: this site no longer reads the profile, and its copies of the reviews are deleted.',
  )
}
