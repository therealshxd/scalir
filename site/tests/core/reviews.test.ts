// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import { consentUrl, exchangeCode, GoogleError } from '@/core/google/oauth'
import { explainGoogleError, listLocations, listReviews } from '@/core/reviews/google'
import {
  displayName,
  fill,
  formatRating,
  freshSince,
  type GoogleReview,
  isFresh,
  originalText,
  planSync,
  showsByRule,
  starsOf,
  type StoredReview,
  toReviewData,
} from '@/core/reviews/rules'

const LOCATION = 'accounts/111/locations/222'

const google = (id: string, over: Partial<GoogleReview> = {}): GoogleReview => ({
  reviewId: id,
  reviewer: { displayName: 'Jane Smith', isAnonymous: false },
  starRating: 'FIVE',
  comment: 'Lovely work, tidy fitters.',
  createTime: '2026-10-01T10:00:00Z',
  updateTime: '2026-10-01T10:00:00Z',
  ...over,
})

const stored = (id: string, over: Partial<StoredReview> = {}): StoredReview => ({
  ...toReviewData(google(id), LOCATION)!,
  id: `doc-${id}`,
  show: true,
  shownBy: 'rule',
  ...over,
})

describe('Google reviews: what comes from Google', () => {
  it('reads star ratings, and nothing for an unspecified one', () => {
    expect(starsOf('FIVE')).toBe(5)
    expect(starsOf('ONE')).toBe(1)
    expect(starsOf('STAR_RATING_UNSPECIFIED')).toBe(0)
    expect(starsOf(undefined)).toBe(0)
  })

  it('keeps the reviewer’s own words, never Google’s translation', () => {
    expect(originalText('(Translated by Google) Great job\n\n(Original)\nTrès bon travail')).toBe(
      'Très bon travail',
    )
    expect(originalText('(Translated by Google) Great job')).toBe('Great job')
    expect(originalText('  Brilliant service  ')).toBe('Brilliant service')
    expect(originalText(undefined)).toBe('')
  })

  it('keeps an anonymous reviewer anonymous, and skips a review without an id', () => {
    const anonymous = toReviewData(
      google('a', { reviewer: { isAnonymous: true, displayName: 'X' } }),
      LOCATION,
    )
    expect(anonymous).toMatchObject({ anonymous: true, reviewer: '' })
    expect(toReviewData({ ...google('b'), reviewId: undefined }, LOCATION)).toBeNull()
  })
})

describe('Google reviews: which show by themselves', () => {
  const review = (rating: number, comment = 'Words') => ({ comment, rating })

  it('follows the rule chosen in Site settings', () => {
    expect(showsByRule('fourUp', review(4))).toBe(true)
    expect(showsByRule('fourUp', review(3))).toBe(false)
    expect(showsByRule('fiveStars', review(4))).toBe(false)
    expect(showsByRule('all', review(1))).toBe(true)
    expect(showsByRule('none', review(5))).toBe(false)
    expect(showsByRule(undefined, review(4))).toBe(true)
  })

  it('never shows a review with no words by itself', () => {
    expect(showsByRule('all', review(5, '  '))).toBe(false)
  })
})

describe('Google reviews: keeping the copies in step', () => {
  it('adds new reviews by the rule, and marks unchanged ones as seen', () => {
    const plan = planSync({
      complete: true,
      fetched: [google('1'), google('2', { starRating: 'TWO' })],
      location: LOCATION,
      rule: 'fourUp',
      stored: [stored('1')],
    })
    expect(plan.seen).toEqual(['doc-1'])
    expect(plan.create).toHaveLength(1)
    expect(plan.create[0]).toMatchObject({ reviewId: '2', rating: 2, show: false, shownBy: 'rule' })
    expect(plan.update).toEqual([])
    expect(plan.remove).toEqual([])
  })

  it('updates an edited review, and the rule decides again unless an admin chose', () => {
    const edited = google('1', { starRating: 'TWO', updateTime: '2026-11-01T10:00:00Z' })
    const byRule = planSync({
      complete: true,
      fetched: [edited],
      location: LOCATION,
      rule: 'fourUp',
      stored: [stored('1')],
    })
    expect(byRule.update).toEqual([
      { id: 'doc-1', data: expect.objectContaining({ rating: 2, show: false }) },
    ])

    const byAdmin = planSync({
      complete: true,
      fetched: [edited],
      location: LOCATION,
      rule: 'fourUp',
      stored: [stored('1', { shownBy: 'admin', show: true })],
    })
    expect(byAdmin.update[0].data).toMatchObject({ rating: 2 })
    expect(byAdmin.update[0].data).not.toHaveProperty('show')
  })

  it('applies a changed rule to the reviews it decided, not to an admin’s choices', () => {
    const plan = planSync({
      complete: true,
      fetched: [google('1', { starRating: 'FOUR' }), google('2', { starRating: 'FOUR' })],
      location: LOCATION,
      rule: 'fiveStars',
      stored: [stored('1', { rating: 4 }), stored('2', { rating: 4, shownBy: 'admin' })],
    })
    expect(plan.update).toEqual([{ id: 'doc-1', data: expect.objectContaining({ show: false }) }])
    expect(plan.seen).toEqual(['doc-2'])
  })

  it('removes reviews gone from Google, but only after reading every page', () => {
    const base = {
      fetched: [google('1')],
      location: LOCATION,
      rule: 'fourUp' as const,
      stored: [stored('1'), stored('2')],
    }
    expect(planSync({ ...base, complete: true }).remove).toEqual(['doc-2'])
    expect(planSync({ ...base, complete: false }).remove).toEqual([])
  })

  it('removes copies from another business profile even after a partial read', () => {
    const plan = planSync({
      complete: false,
      fetched: [],
      location: LOCATION,
      rule: 'fourUp',
      stored: [stored('9', { location: 'accounts/111/locations/999' })],
    })
    expect(plan.remove).toEqual(['doc-9'])
  })

  it('ignores the same review twice in one read', () => {
    const plan = planSync({
      complete: true,
      fetched: [google('1'), google('1')],
      location: LOCATION,
      rule: 'all',
      stored: [],
    })
    expect(plan.create).toHaveLength(1)
  })
})

describe('Google reviews: how they read', () => {
  it('shortens names to a first name and initial unless asked not to', () => {
    expect(displayName('Jane Smith', 'initial')).toBe('Jane S.')
    expect(displayName('Jane van der Berg', 'initial')).toBe('Jane B.')
    expect(displayName('Jane Smith', 'full')).toBe('Jane Smith')
    expect(displayName('Cher', 'initial')).toBe('Cher')
  })

  it('fills the wording, leaving unknown placeholders alone', () => {
    expect(fill('{rating} out of 5 from {count} reviews', { count: 127, rating: '4.9' })).toBe(
      '4.9 out of 5 from 127 reviews',
    )
    expect(fill('{other}', {})).toBe('{other}')
    expect(fill(null, {})).toBe('')
  })

  it('rounds the rating to one place', () => {
    expect(formatRating(4.86)).toBe('4.9')
    expect(formatRating(5)).toBe('5')
  })

  it('stops showing copies not refreshed for 30 days', () => {
    const now = Date.parse('2026-11-30T00:00:00Z')
    expect(isFresh('2026-11-20T00:00:00Z', now)).toBe(true)
    expect(isFresh('2026-10-30T00:00:00Z', now)).toBe(false)
    expect(isFresh(null, now)).toBe(false)
    expect(freshSince(now)).toBe('2026-10-31T00:00:00.000Z')
  })
})

describe('Google reviews: talking to Google', () => {
  afterEach(() => vi.unstubAllGlobals())

  const answers = (...bodies: { status?: number; body: unknown }[]) => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) => {
        calls.push(String(url))
        const next = bodies.shift() ?? { body: {} }
        return new Response(JSON.stringify(next.body), { status: next.status ?? 200 })
      }),
    )
    return calls
  }

  it('reads every page of reviews, with Google’s average and count from the first', async () => {
    const calls = answers(
      {
        body: {
          reviews: [google('1')],
          averageRating: 4.8,
          totalReviewCount: 2,
          nextPageToken: 'p2',
        },
      },
      { body: { reviews: [google('2')] } },
    )
    const read = await listReviews('token', LOCATION)
    expect(read).toMatchObject({ averageRating: 4.8, complete: true, totalReviewCount: 2 })
    expect(read.reviews.map((r) => r.reviewId)).toEqual(['1', '2'])
    expect(calls[0]).toContain(`/v4/${LOCATION}/reviews?pageSize=50`)
    expect(calls[1]).toContain('pageToken=p2')
  })

  it('says a read stopped at the page limit is incomplete', async () => {
    answers({ body: { reviews: [google('1')], nextPageToken: 'more' } })
    expect((await listReviews('token', LOCATION, { maxPages: 1 })).complete).toBe(false)
  })

  it('refuses a profile name that isn’t one, before asking Google', async () => {
    const calls = answers()
    await expect(listReviews('token', 'accounts/1/locations/2/../../x')).rejects.toThrow(
      GoogleError,
    )
    expect(calls).toEqual([])
  })

  it('names each business profile as the reviews path wants it', async () => {
    answers(
      { body: { accounts: [{ name: 'accounts/111' }, { name: 'bad name' }] } },
      {
        body: {
          locations: [
            {
              name: 'locations/222',
              title: 'Mr Wardrobes',
              metadata: {
                mapsUri: 'https://maps.google.com/?cid=1',
                newReviewUri: 'javascript:alert(1)',
              },
            },
          ],
        },
      },
    )
    expect(await listLocations('token')).toEqual([
      {
        name: LOCATION,
        title: 'Mr Wardrobes',
        mapsUri: 'https://maps.google.com/?cid=1',
        newReviewUri: '',
      },
    ])
  })

  it('explains a project Google hasn’t approved yet', async () => {
    answers({
      status: 429,
      body: { error: { code: 429, message: 'Quota exceeded', status: 'RESOURCE_EXHAUSTED' } },
    })
    const error = await listReviews('token', LOCATION).catch((e: unknown) => e)
    expect(explainGoogleError(error)).toMatch(/isn’t approved for the Business Profile APIs/)
  })

  it('explains an API that is switched off', async () => {
    answers({
      status: 403,
      body: {
        error: {
          message: 'API has not been used in project 1',
          status: 'PERMISSION_DENIED',
          details: [{ reason: 'SERVICE_DISABLED' }],
        },
      },
    })
    const error = await listReviews('token', LOCATION).catch((e: unknown) => e)
    expect(explainGoogleError(error)).toMatch(/switched off/)
  })

  it('tells the site’s own failures from Google being out of reach', () => {
    expect(explainGoogleError(new TypeError('fetch failed'))).toMatch(/Couldn’t reach Google/)
    expect(explainGoogleError(new Error('duplicate key value'))).toMatch(/on this site’s side/)
  })
})

describe('Google sign-in', () => {
  afterEach(() => vi.unstubAllGlobals())

  const idToken = (claims: object) =>
    `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.y`

  const client = { clientId: 'client-1', clientSecret: 'secret' }
  const SCOPE = 'https://www.googleapis.com/auth/business.manage'

  it('asks for the scopes, the address and a refresh token', () => {
    const url = new URL(
      consentUrl({
        clientId: 'client-1',
        redirectUri: 'https://x.test/cb',
        scopes: [SCOPE],
        state: 's',
      }),
    )
    expect(url.searchParams.get('scope')).toBe(`openid email ${SCOPE}`)
    expect(url.searchParams.get('access_type')).toBe('offline')
    expect(url.searchParams.get('prompt')).toBe('consent')
    expect(url.searchParams.get('state')).toBe('s')
  })

  it('keeps the refresh token and the account’s verified address', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          refresh_token: 'refresh',
          scope: `openid ${SCOPE}`,
          id_token: idToken({ aud: 'client-1', email: 'owner@example.com', email_verified: true }),
        }),
      ),
    )
    expect(
      await exchangeCode({ client, code: 'c', redirectUri: 'https://x.test/cb', scopes: [SCOPE] }),
    ).toEqual({
      email: 'owner@example.com',
      refreshToken: 'refresh',
    })
  })

  it('refuses a sign-in without the permission or for another client, revoking nothing (one client serves several sites)', async () => {
    const fetch = vi.fn(async (url: string | URL) =>
      String(url).includes('revoke')
        ? new Response('')
        : Response.json({ refresh_token: 'refresh', scope: 'openid', id_token: idToken({}) }),
    )
    vi.stubGlobal('fetch', fetch)
    await expect(
      exchangeCode({ client, code: 'c', redirectUri: 'r', scopes: [SCOPE] }),
    ).rejects.toMatchObject({
      reason: 'missing_scopes',
    })
    expect(fetch.mock.calls.some(([url]) => String(url).includes('revoke'))).toBe(false)

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL) =>
        String(url).includes('revoke')
          ? new Response('')
          : Response.json({
              refresh_token: 'refresh',
              scope: SCOPE,
              id_token: idToken({ aud: 'someone-else', email: 'a@b.c', email_verified: true }),
            }),
      ),
    )
    await expect(
      exchangeCode({ client, code: 'c', redirectUri: 'r', scopes: [SCOPE] }),
    ).rejects.toMatchObject({
      reason: 'no_email',
    })
  })
})
