import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'

import { getCachedGlobal } from '../cache'
import { hasModule, isModuleOn } from '../modules'
import { CONNECTION, REVIEWS } from './constants'
import { displayName, fill, formatRating, freshSince, isFresh } from './rules'
import { reviewsCard } from './sync'

// The Google reviews a site's reviews sections show (the reviews module), in each site's own
// design. Only the ones ticked to show, only while the copy has been refreshed in the last 30 days
// (Business Profile APIs policies → content storage), newest first. Server only.

export type ShownReview = {
  id: number | string
  name: string
  rating: number
  /** For screen readers: "Rated 5 out of 5" */
  starsLabel: string
  text: string
  /** When it was posted on Google (ISO) */
  date: string
}

export type ReviewsSummary = {
  /** Google's average, e.g. 4.9 (null when Google sent none) */
  rating: number | null
  ratingText: string
  count: number | null
  /** "4.9 out of 5 from 127 reviews on Google", or empty to hide it */
  text: string
  starsLabel: string
  /** The business on Google Maps, and Google's page for leaving a review */
  mapsUri: string
  newReviewUri: string
  /** The links' wording: empty hides a link */
  readAll: string
  leaveReview: string
  /** Under each review */
  posted: string
}

export type GoogleReviewsShown = { reviews: ShownReview[]; summary: ReviewsSummary }

type SavedConnection = {
  location?: string | null
  locationTitle?: string | null
  mapsUri?: string | null
  newReviewUri?: string | null
  averageRating?: number | null
  totalReviewCount?: number | null
  syncedAt?: string | null
}

/**
 * The reviews to show and the summary around them, or null while there's nothing to show: the
 * module off or not on this site, not connected, not refreshed for 30 days, or no review ticked.
 * Read once per request, however many reviews sections a page has.
 */
export const getGoogleReviews = cache(async function getGoogleReviews(
  limit = 12,
): Promise<GoogleReviewsShown | null> {
  if (!hasModule('reviews')) return null
  const settings = await getCachedGlobal('site-settings')()
  if (!isModuleOn(settings, 'reviews')) return null

  const payload = await getPayload({ config: configPromise })
  const connection = (await payload.findGlobal({
    slug: CONNECTION,
    depth: 0,
  })) as unknown as SavedConnection
  if (!connection.location || !isFresh(connection.syncedAt)) return null

  const { docs } = await payload.find({
    collection: REVIEWS,
    depth: 0,
    limit,
    sort: '-reviewedAt',
    where: {
      and: [
        { show: { equals: true } },
        { location: { equals: connection.location } },
        { seenAt: { greater_than_equal: freshSince() } },
      ],
    },
  })
  if (!docs.length) return null

  const card = reviewsCard(settings)
  const wording = card.wording ?? {}
  const starsLabel = wording.starsLabel || 'Rated {rating} out of 5'
  const reviews = (docs as unknown as Record<string, unknown>[]).map((doc) => {
    const rating = Number(doc.rating) || 0
    const name = String(doc.reviewer ?? '').trim()
    return {
      id: doc.id as number | string,
      name: name ? displayName(name, card.names) : wording.anonymous || 'A Google user',
      rating,
      starsLabel: fill(starsLabel, { rating }),
      text: String(doc.comment ?? ''),
      date: String(doc.reviewedAt ?? ''),
    }
  })

  const rating = typeof connection.averageRating === 'number' ? connection.averageRating : null
  const count = typeof connection.totalReviewCount === 'number' ? connection.totalReviewCount : null
  const ratingText = rating === null ? '' : formatRating(rating)
  return {
    reviews,
    summary: {
      rating,
      ratingText,
      count,
      text:
        rating !== null && count
          ? fill(wording.summary, { count: count.toLocaleString('en-GB'), rating: ratingText })
          : '',
      starsLabel: rating === null ? '' : fill(starsLabel, { rating: ratingText }),
      mapsUri: connection.mapsUri ?? '',
      newReviewUri: connection.newReviewUri ?? '',
      readAll: connection.mapsUri ? (wording.readAll ?? '') : '',
      leaveReview: connection.newReviewUri ? (wording.leaveReview ?? '') : '',
      posted: wording.posted || 'Posted on Google',
    },
  }
})
