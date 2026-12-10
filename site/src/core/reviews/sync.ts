import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { accessToken, forgetAccessTokens, GoogleError, type OAuthClient } from '../google/oauth'
import { hasModule } from '../modules'
import { decryptSecret, encryptSecret, REVEAL_SECRETS } from '../secrets'
import { CONNECTION, REVIEWS, REVIEWS_SYNC } from './constants'
import { type BusinessLocation, explainGoogleError, getLocation, listReviews } from './google'
import { freshSince, planSync, REVIEWS_PARENT, type ShowRule, type StoredReview } from './rules'

// Keeping the site's copy of the business's Google reviews in step with Google (the reviews
// module): every 6 hours (./task.ts), after connecting and on "Refresh now". Server only.

/** Site settings → Features → Google reviews, as saved */
export type ReviewsCard = {
  enabled?: boolean | null
  clientId?: string | null
  clientSecret?: string | null
  showNew?: ShowRule | null
  names?: 'full' | 'initial' | null
  wording?: {
    summary?: string | null
    readAll?: string | null
    leaveReview?: string | null
    posted?: string | null
    anonymous?: string | null
    starsLabel?: string | null
  } | null
}

export const reviewsCard = (settings: unknown): ReviewsCard =>
  (settings as { features?: { reviews?: ReviewsCard } } | null)?.features?.reviews ?? {}

/** The connection as saved, with the refresh token decrypted (null when it can't be read) */
export type Connection = {
  account?: string | null
  refreshToken: string | null
  locations?: BusinessLocation[] | null
  location?: string | null
  locationTitle?: string | null
  mapsUri?: string | null
  newReviewUri?: string | null
  averageRating?: number | null
  totalReviewCount?: number | null
  syncedAt?: string | null
  checkedAt?: string | null
  error?: string | null
}

const payloadNow = () => getPayload({ config: configPromise })

/**
 * Site settings' reviews card with the client secret readable. No caller's req: reading with
 * REVEAL_SECRETS through it would reveal secrets for the rest of the request (LESSONS → Admin
 * two-factor)
 */
export async function revealedReviewsCard(): Promise<ReviewsCard> {
  const payload = await payloadNow()
  const settings = await payload.findGlobal({
    slug: 'site-settings',
    context: REVEAL_SECRETS,
    depth: 0,
    select: { features: true } as never,
  })
  return reviewsCard(settings)
}

/** The OAuth client from the reviews card, or null until both parts are saved */
export const clientOf = (card: ReviewsCard): OAuthClient | null => {
  const clientId = card.clientId?.trim()
  const clientSecret = card.clientSecret?.trim()
  return clientId && clientSecret ? { clientId, clientSecret } : null
}

export async function readConnection(): Promise<Connection> {
  const payload = await payloadNow()
  const saved = (await payload.findGlobal({ slug: CONNECTION, depth: 0 })) as unknown as Omit<
    Connection,
    'refreshToken'
  > & { refreshToken?: string | null }
  return {
    ...saved,
    refreshToken: saved.refreshToken ? decryptSecret(saved.refreshToken) : null,
    locations: Array.isArray(saved.locations) ? saved.locations : [],
  }
}

/** Saves part of the connection. A refresh token given here is encrypted; null clears it */
export async function saveConnection(patch: Partial<Connection>) {
  const payload = await payloadNow()
  const data: Record<string, unknown> = { ...patch }
  if ('refreshToken' in patch) {
    data.refreshToken = patch.refreshToken ? encryptSecret(patch.refreshToken) : null
  }
  await payload.updateGlobal({ slug: CONNECTION, data: data as never, depth: 0 })
}

/** Everything about the connection forgotten, as before anyone connected */
export const CLEARED: Required<Connection> = {
  account: null,
  refreshToken: null,
  locations: [],
  location: null,
  locationTitle: null,
  mapsUri: null,
  newReviewUri: null,
  averageRating: null,
  totalReviewCount: null,
  syncedAt: null,
  checkedAt: null,
  error: null,
}

export type SyncResult =
  | { ok: true; added: number; updated: number; removed: number; total: number; shown: number }
  | { ok: false; message: string }

// Syncs, sign-ins, profile changes and disconnecting run one at a time in this server, so "Refresh
// now" during the scheduled run can't write over a profile just chosen. The scheduled task may run
// in another copy of this module, so a sync also checks the connection again before writing, and
// its writes come out the same if two syncs make them.
let queue: Promise<unknown> = Promise.resolve()

/** Runs a sync or a change to the connection after any already running */
function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work, work)
  queue = run.catch(() => undefined)
  return run
}

/** Brings the copies in step with Google; says what happened rather than throwing */
export function syncGoogleReviews(): Promise<SyncResult> {
  if (!hasModule('reviews')) return Promise.resolve({ ok: false, message: 'No reviews module.' })
  return exclusive(runSync)
}

const SYNC_CONTEXT = { [REVIEWS_SYNC]: true }

/** Deletes every copy, or every copy from a profile other than this one */
async function removeCopies(keep?: string | null) {
  const payload = await payloadNow()
  await payload.delete({
    collection: REVIEWS,
    context: SYNC_CONTEXT,
    where: keep ? { location: { not_equals: keep } } : { id: { exists: true } },
  })
}

/**
 * Deletes copies not refreshed for 30 days (Google's content may only be kept that long), which
 * happens when syncs keep failing: a sign-in removed in the Google account, or a staging copy that
 * can't read live's sign-in
 */
async function purgeStale() {
  const payload = await payloadNow()
  await payload.delete({
    collection: REVIEWS,
    context: SYNC_CONTEXT,
    where: { or: [{ seenAt: { less_than: freshSince() } }, { seenAt: { exists: false } }] },
  })
}

const sameConnection = (a: Connection, b: Connection) =>
  a.account === b.account && a.location === b.location && a.refreshToken === b.refreshToken

async function runSync(): Promise<SyncResult> {
  const payload = await payloadNow()
  await purgeStale()
  const [card, connection] = await Promise.all([revealedReviewsCard(), readConnection()])
  const client = clientOf(card)
  if (!client) return { ok: false, message: 'Enter the client ID and secret and save first.' }
  if (!connection.refreshToken) {
    return {
      ok: false,
      message: connection.account
        ? 'The saved sign-in can’t be read (the site’s secret changed): connect again.'
        : 'Not connected yet: connect with Google.',
    }
  }
  const location = connection.location
  if (!location || !REVIEWS_PARENT.test(location)) {
    return { ok: false, message: 'Choose the business profile first.' }
  }

  const checkedAt = new Date().toISOString()
  try {
    const token = await accessToken(client, connection.refreshToken)
    const profile = await getLocation(token, location)
    const read = await listReviews(token, location)

    // Someone chose another profile, connected again or disconnected while Google answered
    if (!sameConnection(connection, await readConnection())) {
      return {
        ok: false,
        message: 'The connection changed during the refresh, so nothing was saved. Refresh again.',
      }
    }

    const { docs } = await payload.find({
      collection: REVIEWS,
      depth: 0,
      limit: 0,
      pagination: false,
    })
    const plan = planSync({
      complete: read.complete,
      fetched: read.reviews,
      location,
      rule: card.showNew,
      stored: docs as unknown as StoredReview[],
    })

    const seenAt = new Date().toISOString()
    for (const review of plan.create) {
      const data = { ...review, seenAt }
      await payload
        .create({ collection: REVIEWS, context: SYNC_CONTEXT, data: data as never })
        .catch(async (error: unknown) => {
          // Saved a moment ago by a sync running elsewhere (the review id is unique): refresh it,
          // leaving whether it shows as that sync or an admin set it
          const { docs: found } = await payload.find({
            collection: REVIEWS,
            depth: 0,
            limit: 1,
            where: { reviewId: { equals: review.reviewId } },
          })
          if (!found[0]) throw error
          const { show: _show, shownBy: _shownBy, ...fromGoogle } = data
          await payload.update({
            collection: REVIEWS,
            context: SYNC_CONTEXT,
            data: fromGoogle as never,
            id: found[0].id,
          })
        })
    }
    for (const { id, data } of plan.update) {
      await payload.update({
        collection: REVIEWS,
        context: SYNC_CONTEXT,
        data: { ...data, seenAt } as never,
        id,
      })
    }
    if (plan.seen.length) {
      await payload.update({
        collection: REVIEWS,
        context: SYNC_CONTEXT,
        data: { seenAt } as never,
        where: { id: { in: plan.seen } },
      })
    }
    if (plan.remove.length) {
      await payload.delete({
        collection: REVIEWS,
        context: SYNC_CONTEXT,
        where: { id: { in: plan.remove } },
      })
    }

    await saveConnection({
      locationTitle: profile.title,
      mapsUri: profile.mapsUri,
      newReviewUri: profile.newReviewUri,
      averageRating: read.averageRating,
      totalReviewCount: read.totalReviewCount,
      syncedAt: seenAt,
      checkedAt,
      error: null,
    })
    const { totalDocs: shown } = await payload.count({
      collection: REVIEWS,
      where: { show: { equals: true } },
    })
    const total = plan.create.length + plan.update.length + plan.seen.length
    return {
      ok: true,
      added: plan.create.length,
      updated: plan.update.length,
      removed: plan.remove.length,
      total,
      shown,
    }
  } catch (error) {
    const message = explainGoogleError(error)
    payload.logger.warn({
      msg: 'Google reviews: refresh failed',
      reason: error instanceof GoogleError ? error.reason : undefined,
      status: error instanceof GoogleError ? error.status : undefined,
      // Not Google's answer (the database, a bug): the server's own message, never a token
      error: error instanceof GoogleError ? undefined : String(error),
    })
    await saveConnection({ checkedAt, error: message }).catch(() => undefined)
    return { ok: false, message }
  }
}

/**
 * After signing in: saves the account and its refresh token. Another account than before starts
 * afresh (the old account's profiles and copies go); the same account keeps its chosen profile.
 */
export const saveSignIn = (account: string, refreshToken: string) =>
  exclusive(async () => {
    const before = await readConnection()
    const switched = before.account !== account
    await saveConnection({
      ...(switched ? CLEARED : {}),
      account,
      refreshToken,
      checkedAt: new Date().toISOString(),
      error: null,
    })
    forgetAccessTokens()
    if (switched) await removeCopies()
    return { profile: switched ? null : (before.location ?? null) }
  })

/** Saves the profiles found (when given) and the one chosen, deleting copies from any other */
export const chooseProfile = (chosen: BusinessLocation | null, profiles?: BusinessLocation[]) =>
  exclusive(async () => {
    const before = await readConnection()
    const changed = (chosen?.name ?? null) !== (before.location ?? null)
    await saveConnection({
      ...(profiles ? { locations: profiles } : {}),
      location: chosen?.name ?? null,
      locationTitle: chosen?.title ?? null,
      mapsUri: chosen?.mapsUri ?? null,
      newReviewUri: chosen?.newReviewUri ?? null,
      ...(changed ? { averageRating: null, totalReviewCount: null, syncedAt: null } : {}),
    })
    if (changed) await removeCopies(chosen?.name)
  })

/** Saves what went wrong, for the connection panel */
export const saveConnectionError = (error: string) =>
  exclusive(() => saveConnection({ checkedAt: new Date().toISOString(), error }))

/**
 * Forgets the connection and deletes every copied review: they may only be kept while they're
 * refreshed (Business Profile APIs policies → content storage). The sign-in isn't revoked at
 * Google: that would end the Google account's whole grant to Shad Digital's client, cutting off
 * every other site (live and staging) connected with the same account. Removing the access
 * altogether is the account owner's choice, in their Google account (Security → Third-party apps).
 */
export const disconnectGoogleReviews = () =>
  exclusive(async () => {
    await saveConnection(CLEARED)
    forgetAccessTokens()
    await removeCopies()
  })

/**
 * The scheduled refresh's step with nothing connected: copies left behind (a sync in another copy
 * of this server that finished after a disconnect) go too
 */
export const removeLeftovers = () =>
  exclusive(async () => {
    await purgeStale()
    const connection = await readConnection()
    if (!connection.location) await removeCopies()
  })

/** What "Refresh now" and the connect routes say after a sync */
export const syncMessage = (result: SyncResult) =>
  result.ok
    ? `Refreshed: ${result.total} ${result.total === 1 ? 'review' : 'reviews'} from Google (${result.added} new, ${result.removed} removed), ${result.shown} shown on the site.`
    : result.message
