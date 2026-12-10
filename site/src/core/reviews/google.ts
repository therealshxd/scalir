import { GoogleError, googleGet } from '../google/oauth'
import { ACCOUNT_NAME, type GoogleReview, LOCATION_NAME, REVIEWS_PARENT } from './rules'

// Google's Business Profile APIs for the reviews module, with no package: the accounts and
// business profiles (locations) the signed-in Google account owns or manages, and a profile's
// reviews. Google must approve the Google Cloud project first: until then every request is
// refused for quota (docs/deployment.md → Google reviews). Server only.

/** What the site asks for: to read the business profiles the account manages, and their reviews */
export const REVIEWS_SCOPE = 'https://www.googleapis.com/auth/business.manage'

const ACCOUNTS_API = 'https://mybusinessaccountmanagement.googleapis.com/v1'
const INFO_API = 'https://mybusinessbusinessinformation.googleapis.com/v1'
const REVIEWS_API = 'https://mybusiness.googleapis.com/v4'

/** A business profile the account can see, named as the v4 reviews path wants it */
export type BusinessLocation = {
  /** "accounts/1/locations/2" */
  name: string
  title: string
  mapsUri: string
  newReviewUri: string
}

type GoogleLocation = {
  name?: string
  title?: string
  metadata?: { mapsUri?: string; newReviewUri?: string }
}

const httpsOnly = (url?: string) => (url && /^https:\/\//.test(url) ? url : '')

const toLocation = (account: string, location: GoogleLocation): BusinessLocation | null =>
  location.name && LOCATION_NAME.test(location.name)
    ? {
        name: `${account}/${location.name}`,
        title: location.title?.trim() || location.name,
        mapsUri: httpsOnly(location.metadata?.mapsUri),
        newReviewUri: httpsOnly(location.metadata?.newReviewUri),
      }
    : null

/** Every page of a list, up to a limit, so a runaway answer can't loop forever */
async function allPages<T, P extends { nextPageToken?: string }>(
  token: string,
  url: (pageToken?: string) => URL,
  items: (page: P) => T[] | undefined,
  maxPages = 20,
) {
  const out: T[] = []
  let pageToken: string | undefined
  for (let i = 0; i < maxPages; i++) {
    const page = await googleGet<P>(token, url(pageToken))
    out.push(...(items(page) ?? []))
    pageToken = page.nextPageToken
    if (!pageToken) break
  }
  return out
}

/** Every business profile (location) the signed-in account owns or manages, across its accounts */
export async function listLocations(token: string): Promise<BusinessLocation[]> {
  const accounts = await allPages<
    { name?: string },
    { accounts?: { name?: string }[]; nextPageToken?: string }
  >(
    token,
    (pageToken) => {
      const url = new URL(`${ACCOUNTS_API}/accounts`)
      url.searchParams.set('pageSize', '20')
      if (pageToken) url.searchParams.set('pageToken', pageToken)
      return url
    },
    (page) => page.accounts,
  )
  const locations: BusinessLocation[] = []
  for (const account of accounts) {
    if (!account.name || !ACCOUNT_NAME.test(account.name)) continue
    const found = await allPages<
      GoogleLocation,
      { locations?: GoogleLocation[]; nextPageToken?: string }
    >(
      token,
      (pageToken) => {
        const url = new URL(`${INFO_API}/${account.name}/locations`)
        url.searchParams.set('readMask', 'name,title,metadata')
        url.searchParams.set('pageSize', '100')
        if (pageToken) url.searchParams.set('pageToken', pageToken)
        return url
      },
      (page) => page.locations,
    )
    for (const location of found) {
      const item = toLocation(account.name, location)
      if (item && !locations.some((l) => l.name === item.name)) locations.push(item)
    }
  }
  return locations
}

/** One business profile's name and links, read again at each sync */
export async function getLocation(token: string, name: string): Promise<BusinessLocation> {
  if (!REVIEWS_PARENT.test(name)) throw new GoogleError('Not a business profile', 'bad_location')
  const [account, location] = [
    name.split('/').slice(0, 2).join('/'),
    name.split('/').slice(2).join('/'),
  ]
  const url = new URL(`${INFO_API}/${location}`)
  url.searchParams.set('readMask', 'name,title,metadata')
  const found = toLocation(account, await googleGet<GoogleLocation>(token, url))
  if (!found) throw new GoogleError('Google returned no business profile', 'bad_location')
  return found
}

export type ReviewsRead = {
  reviews: GoogleReview[]
  averageRating: number | null
  totalReviewCount: number | null
  /** Every page was read (false when it stopped at the page limit) */
  complete: boolean
}

/** A profile's reviews, newest change first, 50 a page, up to `maxPages` pages */
export async function listReviews(
  token: string,
  name: string,
  { maxPages = 40 }: { maxPages?: number } = {},
): Promise<ReviewsRead> {
  if (!REVIEWS_PARENT.test(name)) throw new GoogleError('Not a business profile', 'bad_location')
  const out: ReviewsRead = {
    reviews: [],
    averageRating: null,
    totalReviewCount: null,
    complete: false,
  }
  let pageToken: string | undefined
  for (let i = 0; i < maxPages; i++) {
    const url = new URL(`${REVIEWS_API}/${name}/reviews`)
    url.searchParams.set('pageSize', '50')
    url.searchParams.set('orderBy', 'updateTime desc')
    if (pageToken) url.searchParams.set('pageToken', pageToken)
    const page = await googleGet<{
      reviews?: GoogleReview[]
      averageRating?: number
      totalReviewCount?: number
      nextPageToken?: string
    }>(token, url)
    out.reviews.push(...(page.reviews ?? []))
    if (i === 0) {
      out.averageRating = typeof page.averageRating === 'number' ? page.averageRating : null
      out.totalReviewCount =
        typeof page.totalReviewCount === 'number' ? page.totalReviewCount : null
    }
    pageToken = page.nextPageToken
    if (!pageToken) {
      out.complete = true
      break
    }
  }
  return out
}

/**
 * Google's refusal in words an admin can act on. Every Business Profile API answers 429 for quota
 * until Google approves the project (its quota is 0), so a 429 says that first.
 */
export function explainGoogleError(error: unknown): string {
  if (!(error instanceof GoogleError)) {
    const name = error instanceof Error ? error.name : ''
    const unreachable =
      name === 'TimeoutError' ||
      name === 'AbortError' ||
      (error instanceof TypeError && /fetch/i.test(error.message))
    return unreachable
      ? 'Couldn’t reach Google. It will try again at the next refresh.'
      : 'The refresh failed on this site’s side (the server log has the details). It will try again at the next refresh.'
  }
  const { message, reason, status } = error
  if (reason === 'invalid_grant') {
    return 'Google no longer accepts the connection (it was removed from the Google account, its password changed, or it wasn’t used for six months). Connect again.'
  }
  if (reason === 'invalid_client' || reason === 'unauthorized_client') {
    return 'Google doesn’t recognise the client ID and secret. Check them against Shad Digital’s Google Cloud project, save, and connect again.'
  }
  if (status === 429 || reason === 'RATE_LIMIT_EXCEEDED' || reason === 'rateLimitExceeded') {
    return 'Google refused for quota: the Google Cloud project isn’t approved for the Business Profile APIs yet (its quota is 0), or it’s over its limit. See docs/deployment.md → Google reviews.'
  }
  if (
    reason === 'SERVICE_DISABLED' ||
    reason === 'accessNotConfigured' ||
    /has not been used|is disabled/i.test(message)
  ) {
    return 'One of the Business Profile APIs is switched off in the Google Cloud project: enable the Google My Business API, My Business Account Management API and My Business Business Information API, wait a few minutes and try again.'
  }
  if (status === 403 || reason === 'PERMISSION_DENIED') {
    return 'Google says this account can’t read that business profile: sign in with an account that owns or manages it.'
  }
  if (status === 404 || reason === 'NOT_FOUND') {
    return 'Google can’t find that business profile any more. Connect again and choose it.'
  }
  return `Google said: ${message}`
}
