import type { Media } from '@/payload-types'

import type { Video } from '../video/videos'

// A gallery as the core reads it. Its own type, not the generated one, so the core compiles in a
// site without the galleries module (src/core/modules.ts).

export type GalleryCategory = { id: number; title: string; slug?: string | null }

export type GalleryDoc = {
  id: number
  title: string
  slug?: string | null
  date: string
  description?: string | null
  images?: (Media | number)[] | null
  cover?: Media | number | null
  videos?: Video[] | null
  categories?: (GalleryCategory | number)[] | null
  listed?: boolean | null
  meta?: {
    title?: string | null
    description?: string | null
    image?: Media | number | null
  } | null
  updatedAt: string
  /** Joins from the records that link to it (`linkedFrom`), by collection */
  [joined: string]: unknown
}

/** The gallery's wording in Site settings → Galleries (./settings.ts). */
export type GalleryWording = {
  photoCount: string
  all: string
  allYears: string
  viewGallery: string
  seeAll: string
  backLink: string
  empty: string
}
