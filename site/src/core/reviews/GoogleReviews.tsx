import React from 'react'

import { getGoogleReviewsSettings } from './data'
import { GooglePanel } from './GooglePanel'
import { ReviewCards } from './ReviewCards'

/**
 * The business's Google reviews as Site settings → Features → Google reviews says: the cards (in the
 * site's design, Google's panel standing in when they can't load) or Google's panel. Renders nothing
 * when they're off, have no place, or lack the key they need, so a reviews section can show its own
 * content instead: check with `getGoogleReviewsSettings()` first. `logo` is Google's logo file for
 * the rating card: by default the white one the core ships (public/brand), for its dark card.
 */
export async function GoogleReviews({ logo = '/brand/google-maps-white.svg' }: { logo?: string }) {
  const reviews = await getGoogleReviewsSettings()
  if (!reviews) return null
  if (reviews.display === 'panel' && reviews.panel)
    return <GooglePanel {...reviews.panel} link={reviews.wording.all} placeId={reviews.placeId} />
  return (
    <ReviewCards logo={logo} panel={reviews.panel} placeId={reviews.placeId} wording={reviews.wording} />
  )
}
