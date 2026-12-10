// Google reviews (the reviews module): the rules, with no database or network, so they can be
// tested. What comes from Google, how a stored copy is kept in step with it, which reviews show
// by themselves, and how names and the summary read. No server code.

/** A review as Google's Business Profile API returns it (v4 accounts.locations.reviews) */
export type GoogleReview = {
  reviewId?: string
  reviewer?: { displayName?: string; isAnonymous?: boolean }
  starRating?: string
  comment?: string
  createTime?: string
  updateTime?: string
}

/** What the site keeps of a review: only what it shows, refreshed at every sync */
export type ReviewData = {
  reviewId: string
  location: string
  rating: number
  reviewer: string
  anonymous: boolean
  comment: string
  reviewedAt: string
  editedAt: string
}

/** A stored copy, with the admin's choice */
export type StoredReview = ReviewData & {
  id: number | string
  show?: boolean | null
  /** Who last decided whether it shows: the rule in Site settings, or an admin by hand */
  shownBy?: 'rule' | 'admin' | null
}

/** Which new reviews show on the site without an admin ticking them */
export type ShowRule = 'fiveStars' | 'fourUp' | 'all' | 'none'

export const SHOW_RULES: { label: string; value: ShowRule }[] = [
  { label: 'Five stars', value: 'fiveStars' },
  { label: 'Four and five stars', value: 'fourUp' },
  { label: 'Every review', value: 'all' },
  { label: 'None: an admin ticks each one', value: 'none' },
]

/**
 * Google's content may only be kept for a limited time (Business Profile APIs policies → content
 * storage: "no more than 30 calendar days"): a copy not refreshed for this long isn't shown.
 */
export const MAX_AGE_DAYS = 30

const STARS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 }

/** "FIVE" → 5; anything else (STAR_RATING_UNSPECIFIED) → 0 */
export const starsOf = (rating?: string) => STARS[rating ?? ''] ?? 0

/**
 * The reviewer's own words. A review in another language comes as Google's translation followed
 * by the original ("(Translated by Google) …\n\n(Original)\n…"): the original is kept, never the
 * machine translation.
 */
export function originalText(comment?: string | null) {
  const text = (comment ?? '').trim()
  const original = text.match(/\(Original\)\s*\n([\s\S]*)$/)
  if (original) return original[1].trim()
  return text.replace(/^\(Translated by Google\)\s*/, '').trim()
}

/** Google's review as the site keeps it (null without its id) */
export function toReviewData(review: GoogleReview, location: string): ReviewData | null {
  if (!review.reviewId) return null
  const anonymous = !!review.reviewer?.isAnonymous || !review.reviewer?.displayName?.trim()
  return {
    reviewId: review.reviewId,
    location,
    rating: starsOf(review.starRating),
    reviewer: anonymous ? '' : review.reviewer!.displayName!.trim(),
    anonymous,
    comment: originalText(review.comment),
    reviewedAt: review.createTime ?? review.updateTime ?? new Date(0).toISOString(),
    editedAt: review.updateTime ?? review.createTime ?? new Date(0).toISOString(),
  }
}

/** Whether the rule shows a review by itself. Never one with no words: there'd be nothing to read */
export function showsByRule(
  rule: ShowRule | null | undefined,
  review: Pick<ReviewData, 'comment' | 'rating'>,
) {
  if (!review.comment.trim()) return false
  switch (rule ?? 'fourUp') {
    case 'all':
      return review.rating > 0
    case 'fourUp':
      return review.rating >= 4
    case 'fiveStars':
      return review.rating === 5
    default:
      return false
  }
}

const sameMoment = (a?: string | null, b?: string | null) =>
  !!a && !!b && new Date(a).getTime() === new Date(b).getTime()

/** Whether a stored copy still says what Google says */
const unchanged = (stored: StoredReview, fresh: ReviewData) =>
  stored.location === fresh.location &&
  stored.rating === fresh.rating &&
  stored.reviewer === fresh.reviewer &&
  !!stored.anonymous === fresh.anonymous &&
  stored.comment === fresh.comment &&
  sameMoment(stored.reviewedAt, fresh.reviewedAt) &&
  sameMoment(stored.editedAt, fresh.editedAt)

export type SyncPlan = {
  create: (ReviewData & { show: boolean; shownBy: 'rule' })[]
  update: { id: StoredReview['id']; data: Partial<StoredReview> }[]
  /** Unchanged: only marked as seen */
  seen: StoredReview['id'][]
  /** Gone from Google (or from another location): deleted */
  remove: StoredReview['id'][]
}

/**
 * How the stored copies change to match what Google returned. New reviews show by the rule; a
 * review the rule decided follows the rule again (an edit from five stars to two hides it under
 * "Four and five stars"); one an admin ticked or unticked keeps the admin's choice. Copies Google
 * no longer has are removed, but only after a complete read: a sync that stopped early removes
 * nothing.
 */
export function planSync({
  complete,
  fetched,
  location,
  rule,
  stored,
}: {
  complete: boolean
  fetched: GoogleReview[]
  location: string
  rule: ShowRule | null | undefined
  stored: StoredReview[]
}): SyncPlan {
  const plan: SyncPlan = { create: [], update: [], seen: [], remove: [] }
  const byId = new Map(stored.map((r) => [r.reviewId, r]))
  const found = new Set<string>()

  for (const review of fetched) {
    const fresh = toReviewData(review, location)
    if (!fresh || found.has(fresh.reviewId)) continue
    found.add(fresh.reviewId)
    const copy = byId.get(fresh.reviewId)
    const ruled = showsByRule(rule, fresh)
    if (!copy) {
      plan.create.push({ ...fresh, show: ruled, shownBy: 'rule' })
      continue
    }
    const followsRule = copy.shownBy !== 'admin'
    const showChanges = followsRule && !!copy.show !== ruled
    if (unchanged(copy, fresh) && !showChanges) {
      plan.seen.push(copy.id)
    } else {
      plan.update.push({ id: copy.id, data: { ...fresh, ...(followsRule ? { show: ruled } : {}) } })
    }
  }

  for (const copy of stored) {
    if (found.has(copy.reviewId)) continue
    if (complete || copy.location !== location) plan.remove.push(copy.id)
  }
  return plan
}

/** "Jane Smith" → "Jane S." (style "initial"), or the name as on Google (style "full") */
export function displayName(name: string, style: 'full' | 'initial' | null | undefined) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (style === 'full' || words.length < 2) return words.join(' ')
  const last = words[words.length - 1]
  return `${words[0]} ${Array.from(last)[0]?.toUpperCase() ?? ''}.`
}

/** Fills {rating}, {count} and the like in admin wording */
export const fill = (
  template: string | null | undefined,
  values: Record<string, string | number>,
) =>
  (template ?? '').replace(/\{(\w+)\}/g, (all, key: string) =>
    key in values ? String(values[key]) : all,
  )

/** 4.86 → "4.9", 5 → "5" */
export const formatRating = (rating: number) =>
  (Math.round(rating * 10) / 10).toLocaleString('en-GB', { maximumFractionDigits: 1 })

/** Whether a copy refreshed at this moment may still be shown (MAX_AGE_DAYS) */
export const isFresh = (moment: string | null | undefined, now = Date.now()) =>
  !!moment && now - new Date(moment).getTime() < MAX_AGE_DAYS * 24 * 60 * 60 * 1000

/** The oldest refresh that still counts as fresh, for a database query */
export const freshSince = (now = Date.now()) =>
  new Date(now - MAX_AGE_DAYS * 24 * 60 * 60 * 1000).toISOString()

/** Google's names for an account and a location, before they go into an address */
export const ACCOUNT_NAME = /^accounts\/[\w-]+$/
export const LOCATION_NAME = /^locations\/[\w-]+$/
/** The v4 reviews path: "accounts/1/locations/2" */
export const REVIEWS_PARENT = /^accounts\/[\w-]+\/locations\/[\w-]+$/
