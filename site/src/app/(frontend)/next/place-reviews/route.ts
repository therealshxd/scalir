import { placeReviews } from '@/core/reviews/route'

// POST /next/place-reviews: Google reviews for the cards (the reviews module, src/core/reviews)
export const POST = (request: Request) => placeReviews(request)
