import type { Media } from '@/payload-types'
import { mediaUrl } from '../media'

/** What the photo grid and lightbox need from a photo, small enough to send to the browser. */
export type PhotoItem = {
  id: number | string
  src: string
  alt: string
  width: number
  height: number
  /** Focal point as a CSS object-position, so square crops keep the subject in frame */
  position?: string
}

/** Uploads (populated) as photo items, skipping any that are missing or not loaded. */
export const toPhotoItems = (
  media: (Media | number | string | null | undefined)[] | null | undefined,
) =>
  (media ?? []).flatMap((m): PhotoItem[] => {
    if (!m || typeof m !== 'object' || !m.url || !m.width || !m.height) return []
    const { focalX, focalY } = m
    return [
      {
        id: m.id,
        src: mediaUrl(m.url, m.updatedAt),
        alt: m.alt ?? '',
        width: m.width,
        height: m.height,
        position:
          typeof focalX === 'number' && typeof focalY === 'number'
            ? `${focalX}% ${focalY}%`
            : undefined,
      },
    ]
  })
