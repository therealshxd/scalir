import { NextResponse } from 'next/server'

import { consentUrl, newState } from '@/core/google/oauth'
import { adminFrom, onOtherHost, stateCookie } from '@/core/google/routes'
import { hasModule } from '@/core/modules'
import { ROUTES, STATE_COOKIE } from '@/core/reviews/constants'
import { REVIEWS_SCOPE } from '@/core/reviews/google'
import { backToSettings, redirectUri } from '@/core/reviews/routes'
import { clientOf, revealedReviewsCard } from '@/core/reviews/sync'
import { getServerSideURL } from '@/core/url'

// GET /next/google-reviews/connect: the connection panel's "Connect with Google" sends the admin
// to Google's sign-in with a random state, kept in a cookie for the callback to check. Admins
// only, on a site with the reviews module.
export async function GET(request: Request): Promise<Response> {
  if (!hasModule('reviews')) return new Response('Not found', { status: 404 })
  if (onOtherHost(request)) return NextResponse.redirect(`${getServerSideURL()}${ROUTES}/connect`)
  if (!(await adminFrom(request))) return NextResponse.redirect(`${getServerSideURL()}/admin`)
  const client = clientOf(await revealedReviewsCard())
  if (!client) return NextResponse.redirect(backToSettings('setup'))

  const state = newState()
  const response = NextResponse.redirect(
    consentUrl({
      clientId: client.clientId,
      redirectUri: redirectUri(),
      scopes: [REVIEWS_SCOPE],
      state,
    }),
  )
  response.cookies.set(STATE_COOKIE, state, stateCookie(ROUTES))
  return response
}
