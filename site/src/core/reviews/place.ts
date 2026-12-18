// The business's rating and the five reviews Google picks, from the Places API (New), for the review cards.
// Google's terms: shown as they come, never stored, each with its author and a link to it on Google
// Maps. No server code, so the cards can share the types.

export type PlaceReview = {
  id: string
  rating: number
  text: string
  /** "2 weeks ago" */
  when: string
  /** The review itself on Google Maps */
  url: string
  author: { name: string; photo: string; url: string }
}
export type PlaceReviews = { count: number; rating: number; reviews: PlaceReview[] }

/** What's asked of Google. It sets the price: 1,000 of these a month are free (December 2026) */
export const FIELDS = 'rating,userRatingCount,reviews'

type Text = { text?: string }
export type GooglePlace = {
  rating?: number
  userRatingCount?: number
  reviews?: {
    name?: string
    rating?: number
    text?: Text
    originalText?: Text
    relativePublishTimeDescription?: string
    googleMapsUri?: string
    authorAttribution?: { displayName?: string; photoUri?: string; uri?: string }
  }[]
}

const https = (url?: string) => (url && /^https:\/\//.test(url) ? url : '')

/**
 * Google's answer as the cards need it, with only its five-star reviews if asked (the rating and count
 * stay Google's, of every review); null without a rating or any review to show. When the five-star
 * filter leaves none, the rating and count still come back, with no reviews: that's an answer, not a
 * failure (Google's panel standing in would show the reviews the filter left out)
 */
export function toPlaceReviews(
  place: GooglePlace | null,
  { onlyFiveStars = false }: { onlyFiveStars?: boolean } = {},
): PlaceReviews | null {
  const reviews = (place?.reviews ?? []).flatMap((review, i): PlaceReview[] => {
    // The reviewer's own words, not Google's translation
    const text = (review.originalText?.text || review.text?.text || '').trim()
    const name = review.authorAttribution?.displayName?.trim()
    const url = https(review.googleMapsUri)
    // Google's terms need the author and the link to the review beside it
    if (!text || !name || !url || !review.rating) return []
    return [
      {
        id: review.name || String(i),
        author: {
          name,
          photo: https(review.authorAttribution?.photoUri),
          url: https(review.authorAttribution?.uri),
        },
        rating: Math.max(1, Math.min(5, Math.round(review.rating))),
        text,
        url,
        when: review.relativePublishTimeDescription ?? '',
      },
    ]
  })
  if (!reviews.length || !place?.rating || !place.userRatingCount) return null
  return {
    count: place.userRatingCount,
    rating: place.rating,
    reviews: onlyFiveStars ? reviews.filter((review) => review.rating >= 5) : reviews,
  }
}
