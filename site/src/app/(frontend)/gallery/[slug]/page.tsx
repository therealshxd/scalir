import type { Metadata } from 'next'

import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'

import { PageEnd, PageHeader } from '@/components/PageHeader'
import { publicCollections } from '@/core.content'
import { coreUi } from '@/core.ui'
import { cn } from '@/core/cn'
import { formatLongDate } from '@/core/dates'
import { featureEnabled } from '@/core/features'
import { galleryCover, galleryPath, getGalleryBySlug } from '@/core/galleries/data'
import { getGalleryWording } from '@/core/galleries/sections'
import { toPhotoItems } from '@/core/photos/items'
import { PhotoGrid } from '@/core/photos/PhotoGrid'
import { PayloadRedirects } from '@/core/redirects'
import { type AnyDoc, pathIn } from '@/core/seo/content'
import { buildMeta } from '@/core/seo/meta'
import type { Media } from '@/payload-types'

type Args = { params: Promise<{ slug: string }> }

/**
 * One gallery (the galleries module): the site's page header with its date and photo count, every
 * photo and video with the lightbox, and the records that link to it (e.g. its events). Not found
 * while the module is off.
 */
export default async function GalleryPage({ params }: Args) {
  const { slug } = await params
  const url = `/gallery/${slug}`
  if (!(await featureEnabled('galleries'))) notFound()
  const gallery = await getGalleryBySlug(decodeURIComponent(slug))
  if (!gallery) return <PayloadRedirects url={url} />

  const wording = await getGalleryWording()
  const photos = toPhotoItems(gallery.images)
  // Joins from the records linking to it (galleriesCollection's `linkedFrom`), with a page each
  const links = Object.entries(gallery).flatMap(([collection, value]) => {
    const docs = (value as { docs?: unknown[] } | null)?.docs
    if (!Array.isArray(docs)) return []
    return docs.flatMap((doc) => {
      if (!doc || typeof doc !== 'object') return []
      const path = pathIn(publicCollections, collection, doc as AnyDoc)
      const title = (doc as AnyDoc).title
      return path && title ? [{ path, title: String(title) }] : []
    })
  })

  return (
    <>
      <PageHeader
        image={galleryCover(gallery) as Media}
        intro={gallery.description}
        title={gallery.title}
      >
        <p className={cn('mt-6', coreUi.eyebrow)}>
          {formatLongDate(gallery.date)} ·{' '}
          {wording.photoCount.replace('{count}', String(photos.length))}
        </p>
        {links.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-3">
            {links.map((link) => (
              <Link className={coreUi.buttonSecondary} href={link.path} key={link.path}>
                {link.title}
              </Link>
            ))}
          </div>
        )}
      </PageHeader>

      <section className={cn(coreUi.section, coreUi.container)}>
        <PhotoGrid items={photos} videos={gallery.videos} />
      </section>

      <section className={cn(coreUi.container, 'pb-20')}>
        <Link className={coreUi.buttonSecondary} href="/gallery">
          {wording.backLink}
        </Link>
      </section>
      <PageEnd />
    </>
  )
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  if (!(await featureEnabled('galleries'))) return {}
  const gallery = await getGalleryBySlug(decodeURIComponent(slug))
  if (!gallery) return {}

  return buildMeta({
    description:
      gallery.description || `Photos from ${gallery.title}, ${formatLongDate(gallery.date)}.`,
    image: galleryCover(gallery) as Media,
    meta: gallery.meta,
    path: galleryPath(gallery) ?? '/gallery',
    title: gallery.title,
  })
}
