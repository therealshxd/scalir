import type { CollectionSlug } from 'payload'

import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'

import { getCachedGlobal } from '../cache'
import { hasModule, isModuleOn } from '../modules'
import { mediaUrl } from '../media'
import { TIKTOK_VIDEOS, tiktokProfileUrl } from './links'

// The TikTok videos a site's TikTok sections show (the tiktok module), newest first, with the
// account above them. Server only.

/** A cover or profile photo: shown inside a labelled button or beside the name, so with no alt */
export type TikTokPhoto = { url: string }

export type TikTokCard = {
  id: number | string
  /** TikTok's number for the post */
  videoId: string
  title: string
  /** The account's username, for the card's label */
  handle: string
  cover: TikTokPhoto | null
}

export type TikTokProfile = {
  handle: string
  url: string
  followers: string
  followLabel: string
  photo: TikTokPhoto | null
}

export type TikTokFeed = { videos: TikTokCard[]; profile: TikTokProfile | null }

type Upload = { url?: string | null; updatedAt?: string | null }

type TikTokSettings = {
  account?: string | null
  followers?: string | null
  followLabel?: string | null
  profilePhoto?: Upload | number | null
}

const photo = (upload: unknown): TikTokPhoto | null => {
  const file = upload && typeof upload === 'object' ? (upload as Upload) : null
  return file?.url ? { url: mediaUrl(file.url, file.updatedAt) } : null
}

/**
 * The newest videos and the account, or null while there's nothing to show: the module off or not
 * on this site, or no videos yet. Read once per request, however many TikTok sections a page has.
 */
export const getTikTokFeed = cache(async function getTikTokFeed(
  limit = 12,
): Promise<TikTokFeed | null> {
  if (!hasModule('tiktok')) return null
  const settings = await getCachedGlobal('site-settings', 1)()
  if (!isModuleOn(settings, 'tiktok')) return null

  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: TIKTOK_VIDEOS as CollectionSlug,
    depth: 1,
    limit,
    pagination: false,
    sort: '-postedAt',
  })
  if (!docs.length) return null

  const card = ((settings as { features?: { tiktok?: TikTokSettings } }).features?.tiktok ??
    {}) as TikTokSettings
  const account = card.account?.trim().replace(/^@/, '') || ''
  const videos = (docs as unknown as Record<string, unknown>[]).map((doc) => ({
    id: doc.id as number | string,
    videoId: String(doc.videoId ?? ''),
    title: String(doc.title ?? ''),
    handle: String(doc.handle || account),
    cover: photo(doc.cover),
  }))

  return {
    videos,
    profile: account
      ? {
          handle: account,
          url: tiktokProfileUrl(account),
          followers: card.followers ?? '',
          followLabel: card.followLabel || 'Follow',
          photo: photo(card.profilePhoto),
        }
      : null,
  }
})
