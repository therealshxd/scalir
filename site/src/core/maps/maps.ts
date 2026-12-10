import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { getCachedGlobal } from '../cache'
import { hasModule, isModuleOn } from '../modules'
import { REVEAL_SECRETS } from '../secrets'

// Google Maps (the maps module; Site settings → Features → Google Maps): maps through the Maps
// Embed API with the public browser key, and address suggestions through the Places API (New)
// (./places.ts), asked by this server with the encrypted server key. Server code only.

type MapsCard = {
  browserKey?: string | null
  serverKey?: string | null
  wording?: { openInMaps?: string | null; mapTitle?: string | null } | null
}

const mapsCard = (settings: unknown) =>
  (settings as { features?: { maps?: MapsCard | null } | null }).features?.maps ?? null

/**
 * Google Maps as pages see it, from the cached settings (secrets masked): whether it's on, the
 * maps key, whether address suggestions have a key saved, and the wording.
 */
export async function getMapsSettings() {
  const settings = await getCachedGlobal('site-settings')()
  const on = hasModule('maps') && isModuleOn(settings, 'maps')
  const maps = mapsCard(settings)
  return {
    browserKey: on ? maps?.browserKey?.trim() || null : null,
    lookup: on && Boolean(maps?.serverKey),
    on,
    wording: {
      mapTitle: maps?.wording?.mapTitle || 'Map of {place}',
      openInMaps: maps?.wording?.openInMaps || 'Open in Google Maps',
    },
  }
}

// The decrypted key, kept until Site settings change (each typing pause asks for it)
let placesKey: { stamp: string; key: string | null } | null = null

/** The server key for address suggestions in plain text, while Google Maps is on. */
export async function getPlacesKey(): Promise<string | null> {
  const settings = await getCachedGlobal('site-settings')()
  if (!hasModule('maps') || !isModuleOn(settings, 'maps') || !mapsCard(settings)?.serverKey) {
    return null
  }
  const stamp = String((settings as { updatedAt?: string }).updatedAt ?? '')
  if (placesKey?.stamp === stamp) return placesKey.key
  const payload = await getPayload({ config: configPromise })
  // No caller's req: reading with REVEAL_SECRETS through it would reveal secrets for the rest of
  // the request (LESSONS → Admin two-factor)
  const revealed = await payload.findGlobal({
    slug: 'site-settings',
    context: REVEAL_SECRETS,
    depth: 0,
    select: { features: true } as never,
  })
  placesKey = { stamp, key: mapsCard(revealed)?.serverKey?.trim() || null }
  return placesKey.key
}
