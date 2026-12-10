import crypto from 'crypto'

// Signing in with Google from the admin (OAuth for a web server app, no package): Google's consent
// page, the code swapped for a refresh token with the account's address, access tokens from the
// refresh token, and ending the access. Each feature asks for its own scopes and keeps its own
// refresh token, encrypted (Google reviews: ../reviews). Server only.

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke'

/** An OAuth client from Google Cloud (Google Auth Platform → Clients) */
export type OAuthClient = { clientId: string; clientSecret: string }

export class GoogleError extends Error {
  constructor(
    message: string,
    /** Google's own code for it, e.g. invalid_grant, PERMISSION_DENIED, SERVICE_DISABLED */
    readonly reason?: string,
    /** The HTTP status Google answered with */
    readonly status?: number,
  ) {
    super(message)
    this.name = 'GoogleError'
  }
}

/** A request to Google: never cached, given up after 15 seconds */
export const googleFetch = (url: string | URL, init: RequestInit = {}) =>
  fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(15_000) })

type TokenAnswer = {
  access_token?: string
  refresh_token?: string
  id_token?: string
  expires_in?: number
  scope?: string
  error?: string
  error_description?: string
}

async function tokenRequest(params: Record<string, string>): Promise<TokenAnswer> {
  const res = await googleFetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  })
  const body = (await res.json().catch(() => ({}))) as TokenAnswer
  if (!res.ok || body.error) {
    throw new GoogleError(
      body.error_description || body.error || `Google refused the sign-in (${res.status})`,
      body.error,
      res.status,
    )
  }
  return body
}

/** A random value for the sign-in's `state`, checked when Google sends the admin back */
export const newState = () => crypto.randomBytes(32).toString('base64url')

/**
 * Google's sign-in page, asking for the scopes, the account's address and a refresh token
 * (offline, with consent asked each time so Google always sends one)
 */
export function consentUrl({
  clientId,
  redirectUri,
  scopes,
  state,
}: {
  clientId: string
  redirectUri: string
  scopes: string[]
  state: string
}) {
  const url = new URL(AUTH_URL)
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: ['openid', 'email', ...scopes].join(' '),
    access_type: 'offline',
    prompt: 'consent',
    state,
  }).toString()
  return url.toString()
}

/**
 * After Google's sign-in: the code swapped for a refresh token, with the account's address (from
 * the ID token, which comes straight from Google over TLS, so its signature needn't be checked).
 * Refuses a sign-in that left one of the scopes unticked. Nothing is revoked here: revoking any of
 * a user's tokens ends their whole grant to the client, and one client may serve several sites.
 */
export async function exchangeCode({
  client,
  code,
  redirectUri,
  scopes,
}: {
  client: OAuthClient
  code: string
  redirectUri: string
  scopes: string[]
}) {
  const answer = await tokenRequest({
    grant_type: 'authorization_code',
    code,
    client_id: client.clientId,
    client_secret: client.clientSecret,
    redirect_uri: redirectUri,
  })
  const granted = (answer.scope ?? '').split(' ')
  if (!scopes.every((scope) => granted.includes(scope))) {
    throw new GoogleError('Not every permission was given', 'missing_scopes')
  }
  if (!answer.refresh_token) {
    throw new GoogleError('Google sent no refresh token', 'no_refresh_token')
  }
  const claims = JSON.parse(
    Buffer.from(String(answer.id_token ?? '').split('.')[1] ?? '', 'base64url').toString() || '{}',
  ) as { email?: string; email_verified?: boolean; aud?: string }
  if (!claims.email || claims.email_verified !== true || claims.aud !== client.clientId) {
    throw new GoogleError('Google sent no account address', 'no_email')
  }
  return { refreshToken: answer.refresh_token, email: claims.email }
}

/**
 * Ends the access a token belongs to; best effort. Revoking any of a user's tokens ends their whole
 * grant to the OAuth client: only for a client that serves this one site.
 */
export async function revokeToken(token: string) {
  await googleFetch(REVOKE_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token }),
  }).catch(() => undefined)
}

// Access tokens last an hour; kept until a minute before
const accessTokens = new Map<string, { token: string; expires: number }>()

/** An access token from the refresh token, reused while it lasts */
export async function accessToken(client: OAuthClient, refreshToken: string) {
  const key = crypto
    .createHash('sha256')
    .update(`${client.clientId}\n${refreshToken}`)
    .digest('hex')
  const kept = accessTokens.get(key)
  if (kept && kept.expires > Date.now() + 60_000) return kept.token
  const answer = await tokenRequest({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: client.clientId,
    client_secret: client.clientSecret,
  })
  if (!answer.access_token) throw new GoogleError('Google sent no access token')
  accessTokens.set(key, {
    token: answer.access_token,
    expires: Date.now() + (answer.expires_in ?? 3600) * 1000,
  })
  return answer.access_token
}

/** Forgets the access tokens made from a refresh token (after disconnecting) */
export const forgetAccessTokens = () => accessTokens.clear()

type ApiError = {
  error?: {
    code?: number
    message?: string
    status?: string
    errors?: { reason?: string }[]
    details?: { reason?: string }[]
  }
}

/**
 * A GET from one of Google's JSON APIs with an access token. Google's error becomes a GoogleError
 * with its reason: from `details` (SERVICE_DISABLED), `errors` (rateLimitExceeded) or `status`
 * (PERMISSION_DENIED), in that order.
 */
export async function googleGet<T>(token: string, url: string | URL): Promise<T> {
  const res = await googleFetch(url, { headers: { authorization: `Bearer ${token}` } })
  const data = (await res.json().catch(() => ({}))) as T & ApiError
  if (!res.ok) {
    const error = data.error
    throw new GoogleError(
      error?.message || `Google answered ${res.status}`,
      error?.details?.find((d) => d.reason)?.reason || error?.errors?.[0]?.reason || error?.status,
      res.status,
    )
  }
  return data
}
