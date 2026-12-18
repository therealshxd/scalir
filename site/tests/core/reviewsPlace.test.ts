// Google reviews from the Places API (src/core/reviews): the parser, the visit's one lookup, the
// lookup's limits, and the settings helpers
import { describe, expect, it } from 'vitest'

import { type GooglePlace, toPlaceReviews } from '@/core/reviews/place'

const review = {
  name: 'places/x/reviews/1',
  rating: 4,
  text: { text: 'Good work' },
  originalText: { text: 'Buen trabajo' },
  relativePublishTimeDescription: '2 weeks ago',
  googleMapsUri: 'https://www.google.com/maps/reviews/1',
  authorAttribution: {
    displayName: 'Jane Smith',
    photoUri: 'https://lh3.googleusercontent.com/a/1',
    uri: 'https://www.google.com/maps/contrib/1',
  },
}
const place = (over: Partial<GooglePlace> = {}): GooglePlace => ({
  rating: 4.9,
  userRatingCount: 26,
  reviews: [review],
  ...over,
})

describe('Google reviews as cards', () => {
  it('keeps the reviewer’s own words, their name and photo, and the link to the review', () => {
    expect(toPlaceReviews(place())).toEqual({
      count: 26,
      rating: 4.9,
      reviews: [
        {
          id: 'places/x/reviews/1',
          author: {
            name: 'Jane Smith',
            photo: 'https://lh3.googleusercontent.com/a/1',
            url: 'https://www.google.com/maps/contrib/1',
          },
          rating: 4,
          text: 'Buen trabajo',
          url: 'https://www.google.com/maps/reviews/1',
          when: '2 weeks ago',
        },
      ],
    })
  })

  it('leaves out a review with no words, no author or no safe link', () => {
    const reviews = [
      { ...review, text: undefined, originalText: undefined },
      { ...review, authorAttribution: {} },
      { ...review, googleMapsUri: 'javascript:alert(1)' },
    ]
    expect(toPlaceReviews(place({ reviews }))).toBeNull()
    expect(toPlaceReviews(place({ reviews: [...reviews, review] }))?.reviews).toHaveLength(1)
  })

  it('shows only five-star reviews when asked, with Google’s own rating and count', () => {
    const reviews = [review, { ...review, name: 'five', rating: 5 }]
    const found = toPlaceReviews(place({ reviews }), { onlyFiveStars: true })
    expect(found?.reviews.map((r) => r.id)).toEqual(['five'])
    expect(found).toMatchObject({ count: 26, rating: 4.9 })
    // None at five stars: the rating and count still, and no panel showing the others
    expect(toPlaceReviews(place(), { onlyFiveStars: true })).toEqual({ count: 26, rating: 4.9, reviews: [] })
  })

  it('is nothing without a rating, so the page shows Google’s panel', () => {
    expect(toPlaceReviews(null)).toBeNull()
    expect(toPlaceReviews(place({ rating: undefined }))).toBeNull()
    expect(toPlaceReviews(place({ reviews: undefined }))).toBeNull()
  })
})
