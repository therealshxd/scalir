import configPromise from '@payload-config'
import { type CollectionSlug, getPayload } from 'payload'
import { cache } from 'react'

import type { GalleryDoc } from './types'

export { galleryPath } from './paths'

const galleries = 'galleries' as CollectionSlug

/** Galleries shown on the Gallery page, newest first, with their photos and categories loaded. */
export const getListedGalleries = cache(async () => {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: galleries,
    depth: 1,
    limit: 500,
    overrideAccess: false,
    pagination: false,
    sort: '-date',
    where: { listed: { equals: true } },
  })
  return docs as unknown as GalleryDoc[]
})

/** One gallery with its photos loaded, from a block or post that may only hold its id. */
export async function getGallery(gallery: GalleryDoc | number | null | undefined) {
  if (!gallery) return null
  if (typeof gallery === 'object' && gallery.images?.every((i) => typeof i === 'object')) {
    return gallery
  }
  const payload = await getPayload({ config: configPromise })
  return (await payload
    .findByID({
      collection: galleries,
      depth: 1,
      id: typeof gallery === 'object' ? gallery.id : gallery,
      overrideAccess: false,
    })
    .catch(() => null)) as GalleryDoc | null
}

/** A published gallery by its slug, for its page. */
export const getGalleryBySlug = cache(async (slug: string) => {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: galleries,
    depth: 1,
    limit: 1,
    overrideAccess: false,
    pagination: false,
    where: { slug: { equals: slug } },
  })
  return (docs[0] as unknown as GalleryDoc) ?? null
})

/** The photo on its card: the chosen cover, or the first photo. */
export const galleryCover = (gallery: GalleryDoc) => gallery.cover || gallery.images?.[0]

/** "{count} photos" filled in. */
export const photoCount = (gallery: GalleryDoc, wording: string) =>
  wording.replace('{count}', String(gallery.images?.length ?? 0))
