import { type NextRequest, NextResponse } from 'next/server'

import { accessToken, exchangeCode, GoogleError } from '@/core/google/oauth'
import { adminFrom, stateMatches } from '@/core/google/routes'
import { hasModule } from '@/core/modules'
import { ROUTES, STATE_COOKIE } from '@/core/reviews/constants'
import { explainGoogleError, listLocations, REVIEWS_SCOPE } from '@/core/reviews/google'
import { backToSettings, redirectUri } from '@/core/reviews/routes'
import {
  chooseProfile,
  clientOf,
  revealedReviewsCard,
  saveConnectionError,
  saveSignIn,
  syncGoogleReviews,
} from '@/core/reviews/sync'
import { getServerSideURL } from '@/core/url'

// GET /next/google-reviews/callback: Google's sign-in comes back here. Checks it's the admin who
// left from the connect button (the state), swaps the code for a refresh token and saves it
// encrypted with the account's address, finds the business profiles the account manages, keeps
// the one chosen before (or the only one), and brings its reviews in. Then back to Site settings.
// Admins only.
export async function GET(request: NextRequest): Promise<Response> {
  if (!hasModule('reviews')) return new Response('Not found', { status: 404 })
  const done = (result: string) => {
    const response = NextResponse.redirect(backToSettings(result))
    response.cookies.set(STATE_COOKIE, '', { maxAge: 0, path: ROUTES })
    return response
  }
  if (!(await adminFrom(request))) return NextResponse.redirect(`${getServerSideURL()}/admin`)
  if (!stateMatches(request, STATE_COOKIE)) return done('state')

  const params = new URL(request.url).searchParams
  if (params.get('error')) return done('denied')
  const code = params.get('code')
  if (!code) return done('failed')
  const client = clientOf(await revealedReviewsCard())
  if (!client) return done('setup')

  let account: { email: string; refreshToken: string }
  try {
    account = await exchangeCode({
      client,
      code,
      redirectUri: redirectUri(),
      scopes: [REVIEWS_SCOPE],
    })
  } catch (error) {
    const reason = error instanceof GoogleError ? error.reason : undefined
    if (reason === 'missing_scopes') return done('scopes')
    if (reason === 'invalid_client' || reason === 'unauthorized_client') return done('client')
    return done('failed')
  }

  // A different account from before starts afresh; the same one keeps its profile
  const { profile } = await saveSignIn(account.email, account.refreshToken)

  let profiles
  try {
    profiles = await listLocations(await accessToken(client, account.refreshToken))
  } catch (error) {
    await saveConnectionError(explainGoogleError(error))
    return done('profiles')
  }
  const chosen =
    profiles.find((l) => l.name === profile) ?? (profiles.length === 1 ? profiles[0] : null)
  await chooseProfile(chosen, profiles)
  if (!profiles.length) return done('none')
  if (!chosen) return done('choose')
  const result = await syncGoogleReviews()
  return done(result.ok ? 'connected' : 'refresh')
}
