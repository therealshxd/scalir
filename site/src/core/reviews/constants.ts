import type { CollectionSlug, GlobalSlug } from 'payload'

// The reviews module's names. Only with the module: the slugs aren't in a site's generated types
// without it, hence the casts. No server code.

export const REVIEWS = 'google-reviews' as CollectionSlug
export const CONNECTION = 'google-reviews-connection' as GlobalSlug

/** Passed as `context` by the sync, so its writes aren't taken for an admin's choice */
export const REVIEWS_SYNC = 'googleReviewsSync'

/** The routes the admin's connection panel uses (src/app/(frontend)/next/google-reviews) */
export const ROUTES = '/next/google-reviews'
export const CALLBACK_PATH = `${ROUTES}/callback`
export const STATE_COOKIE = 'google_reviews_state'

/** How the way back from Google tells the panel what happened (?googleReviews=…) */
export const RESULT_PARAM = 'googleReviews'
