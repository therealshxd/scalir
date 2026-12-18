import { site } from '@/site.config'

import { getCachedGlobal } from '../cache'
import { getMapsSettings } from '../maps/maps'
import { hasModule, isModuleOn } from '../modules'
import type { PanelKey } from './GooglePanel'
import type { CardWording } from './ReviewCards'

// Google reviews as pages see them (the reviews module, Site settings → Features → Google reviews),
// from the cached settings. Server code only.

export type ReviewsCard = {
  enabled?: boolean | null
  placeId?: string | null
  display?: 'cards' | 'panel' | null
  show?: 'all' | 'fiveStars' | null
  wording?: Partial<Record<'all' | 'count' | 'fiveStarNote' | 'less' | 'more' | 'note' | 'view', string | null>> | null
}

export const reviewsCard = (settings: unknown): ReviewsCard =>
  (settings as { features?: { reviews?: ReviewsCard | null } | null } | null)?.features?.reviews ?? {}

/** The place ID, checked: one long code of letters, digits, _ and - */
export const placeIdOf = (card: ReviewsCard) => {
  const id = card.placeId?.trim() ?? ''
  return /^[\w-]{20,}$/.test(id) ? id : null
}

/** Google's language and region from the site's locale (en-GB: en, GB; en: en, no region) */
export const googleLocale = (locale: string) => {
  const [language, region = ''] = locale.split('-')
  return { language: language || 'en', region: region.toUpperCase() }
}

export type GoogleReviewsSettings = {
  display: 'cards' | 'panel'
  /** For Google's panel (the public maps key), or null without one */
  panel: PanelKey | null
  placeId: string
  wording: CardWording
}

/**
 * Google reviews, if they're on, have a place and can be shown: cards need the address lookup key
 * (checked when they're asked for, by /next/place-reviews), the panel the maps key. Null otherwise,
 * so a reviews section shows its own content instead.
 */
export async function getGoogleReviewsSettings(): Promise<GoogleReviewsSettings | null> {
  if (!hasModule('reviews')) return null
  const settings = await getCachedGlobal('site-settings')()
  if (!isModuleOn(settings, 'reviews')) return null
  const card = reviewsCard(settings)
  const placeId = placeIdOf(card)
  if (!placeId) return null
  const maps = await getMapsSettings()
  const panel: PanelKey | null = maps.browserKey
    ? { apiKey: maps.browserKey, ...googleLocale(site.locale) }
    : null
  const display = card.display === 'panel' ? 'panel' : 'cards'
  if (display === 'panel' && !panel) return null
  if (display === 'cards' && !maps.lookup) return panel ? { ...shown(card, placeId, panel), display: 'panel' } : null
  return { ...shown(card, placeId, panel), display }
}

const shown = (card: ReviewsCard, placeId: string, panel: PanelKey | null) => {
  const w = card.wording ?? {}
  const fiveStars = card.show === 'fiveStars'
  return {
    panel,
    placeId,
    wording: {
      all: w.all || 'Read our reviews on Google',
      count: w.count || '{count} reviews on',
      less: w.less || 'Show less',
      more: w.more || 'Read more',
      note: (fiveStars ? w.fiveStarNote : w.note) ?? '',
      view: w.view || 'View on Google',
    },
  }
}
