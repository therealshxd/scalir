import React from 'react'

import { coreUi } from '@/core.ui'
import { site } from '@/site.config'

import { cn } from '../cn'
import { getMapsSettings } from './maps'
import { mapEmbedUrl, mapsLink } from './place'

/**
 * A Google map of a place (Maps Embed API), loading as it scrolls into view, with an "Open in
 * Google Maps" link under it. Without the maps key only the link shows; while Google Maps is
 * switched off (or not on the site), nothing does. `place` is what you'd type into Google Maps:
 * a name and address (`placeOf` in ./place.ts).
 */
export async function MapEmbed({
  className,
  place,
  zoom = 15,
}: {
  className?: string
  place: string
  zoom?: number
}) {
  if (!place.trim()) return null
  const maps = await getMapsSettings()
  if (!maps.on) return null
  const key = maps.browserKey
  return (
    <div className={className}>
      {key && (
        <iframe
          allowFullScreen
          className={cn('aspect-[4/3] w-full border-0', coreUi.mediaFrame)}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          src={mapEmbedUrl(key, place, zoom, site.locale)}
          title={maps.wording.mapTitle.replaceAll('{place}', place)}
        />
      )}
      <a
        className={cn('inline-flex min-h-11 items-center', coreUi.link, key && 'mt-3')}
        href={mapsLink(place)}
        rel="noopener noreferrer"
        target="_blank"
      >
        {maps.wording.openInMaps}
      </a>
    </div>
  )
}
