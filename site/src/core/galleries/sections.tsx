import Link from 'next/link'
import React, { Suspense } from 'react'

import { coreUi } from '@/core.ui'

import { getCachedGlobal } from '../cache'
import { cn } from '../cn'
import { localDay } from '../dates'
import { featureEnabled } from '../features'
import { PhotoGrid } from '../photos/PhotoGrid'
import { toPhotoItems } from '../photos/items'
import { getGallery, getListedGalleries, galleryPath } from './data'
import { GalleryBrowser, type BrowserItem } from './GalleryBrowser'
import { GalleryCard, GalleryFeature } from './GalleryCard'
import type { GalleryCategory, GalleryDoc, GalleryWording } from './types'

/** Site settings → Galleries. */
export const getGalleryWording = async () =>
  ((await getCachedGlobal('site-settings')()) as unknown as { galleryWording: GalleryWording })
    .galleryWording

type GallerySectionProps = {
  /** The chosen gallery, or its id (typed loosely: the generated type only exists with the module) */
  gallery?: { id: number } | number | null
  display?: 'photos' | 'card' | null
  limit?: number | null
  heading?: string | null
  /** Inside a post's text: no section spacing, a smaller heading */
  inline?: boolean
}

/**
 * The Gallery section: one gallery's first photos (and videos) with a button to the rest, or a card
 * linking to it. Nothing while the galleries module is off (Site settings → Features).
 */
export async function GallerySection({
  gallery: chosen,
  display,
  limit,
  heading,
  inline,
}: GallerySectionProps) {
  if (!(await featureEnabled('galleries'))) return null
  const [gallery, wording] = await Promise.all([
    getGallery(chosen as GalleryDoc | number | null | undefined),
    getGalleryWording(),
  ])
  if (!gallery) return null
  const wrap = inline ? 'not-prose my-12' : cn(coreUi.section, coreUi.container)

  if (display === 'card') {
    return (
      <section className={wrap}>
        <GalleryFeature
          button={wording.viewGallery}
          compact={inline}
          gallery={gallery}
          photoCountLabel={wording.photoCount}
        />
      </section>
    )
  }

  const photos = toPhotoItems(gallery.images)
  const shown = photos.slice(0, limit || undefined)
  return (
    <section className={wrap}>
      <div
        className={cn('flex flex-wrap items-end justify-between gap-6', inline ? 'mb-6' : 'mb-10')}
      >
        <h2 className={inline ? coreUi.heading3 : coreUi.heading2}>{heading || gallery.title}</h2>
        {photos.length > shown.length && (
          <Link className={coreUi.buttonSecondary} href={galleryPath(gallery) ?? '/gallery'}>
            {wording.seeAll.replace('{count}', String(photos.length))}
          </Link>
        )}
      </div>
      <PhotoGrid items={shown} videos={gallery.videos} />
    </section>
  )
}

/**
 * The Gallery index section: every listed gallery as a card, filtered by category and year.
 * Nothing while the galleries module is off.
 */
export async function GalleryIndexSection() {
  if (!(await featureEnabled('galleries'))) return null
  const [galleries, wording] = await Promise.all([getListedGalleries(), getGalleryWording()])

  // Only categories and years that have a gallery become filters
  const categories = new Map<string, string>()
  const items: BrowserItem[] = galleries.map((gallery) => {
    const own = (gallery.categories ?? []).filter(
      (c): c is GalleryCategory => typeof c === 'object',
    )
    own.forEach((c) => c.slug && categories.set(c.slug, c.title))
    return {
      id: gallery.id,
      year: localDay(gallery.date).slice(0, 4),
      categories: own.flatMap((c) => (c.slug ? [c.slug] : [])),
      card: <GalleryCard as="h2" gallery={gallery} photoCountLabel={wording.photoCount} />,
    }
  })
  const years = [...new Set(items.map((item) => item.year))].sort().reverse()

  return (
    <section className={cn(coreUi.section, coreUi.container)}>
      {/* The filters read the address, which needs a Suspense boundary in Next */}
      <Suspense>
        <GalleryBrowser
          categories={[...categories]
            .map(([slug, title]) => ({ slug, title }))
            .sort((a, b) => a.title.localeCompare(b.title))}
          items={items}
          wording={wording}
          years={years}
        />
      </Suspense>
    </section>
  )
}
