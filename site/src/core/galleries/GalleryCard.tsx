import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { MediaImage } from '@/components/MediaImage'
import { coreUi } from '@/core.ui'
import type { Media } from '@/payload-types'

import { cn } from '../cn'
import { formatLongDate } from '../dates'
import { galleryCover, galleryPath, photoCount } from './data'
import type { GalleryDoc } from './types'

/** A gallery as a card: cover photo, photo count, title and date, linking to its page. */
export function GalleryCard({
  gallery,
  photoCountLabel,
  as: Title = 'h3',
}: {
  gallery: GalleryDoc
  photoCountLabel: string
  /** h2 when the card's section has no heading of its own, so heading levels never skip */
  as?: 'h2' | 'h3'
}) {
  return (
    <Link className="group block h-full" href={galleryPath(gallery) ?? '/gallery'}>
      <article className={cn('h-full overflow-hidden', coreUi.card)}>
        <div className="relative aspect-[4/3] overflow-hidden">
          <MediaImage
            alt=""
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            fill
            resource={galleryCover(gallery) as Media}
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          />
          <span className={cn('absolute bottom-4 left-4', coreUi.badge)}>
            {photoCount(gallery, photoCountLabel)}
          </span>
        </div>
        <div className="flex items-end justify-between gap-4 p-5">
          <div>
            <Title className={coreUi.heading3}>{gallery.title}</Title>
            <p className={cn('mt-2', coreUi.muted)}>{formatLongDate(gallery.date)}</p>
          </div>
          <ArrowUpRight className="size-7 shrink-0 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-primary" />
        </div>
      </article>
    </Link>
  )
}

/** A gallery as a wide card for a page or post: cover on one side, title, date, text and a button. */
export function GalleryFeature({
  gallery,
  photoCountLabel,
  button,
  compact,
}: {
  gallery: GalleryDoc
  photoCountLabel: string
  button: string
  /** Inside a post's narrower column: a smaller heading */
  compact?: boolean
}) {
  const href = galleryPath(gallery) ?? '/gallery'
  return (
    <div className={cn('grid overflow-hidden md:grid-cols-2', coreUi.card)}>
      <Link className="group block overflow-hidden" href={href} tabIndex={-1}>
        <MediaImage
          alt=""
          className="aspect-[4/3] h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          resource={galleryCover(gallery) as Media}
          sizes={compact ? '(min-width: 896px) 28rem, 100vw' : '(min-width: 768px) 50vw, 100vw'}
        />
      </Link>
      <div className={cn('flex flex-col justify-between gap-8', compact ? 'p-6' : 'p-6 md:p-10')}>
        <div>
          <span className={coreUi.badge}>{photoCount(gallery, photoCountLabel)}</span>
          <h2 className={cn(compact ? coreUi.heading3 : coreUi.heading2, 'mt-5')}>
            {gallery.title}
          </h2>
          <p className="mt-4 text-lg">{formatLongDate(gallery.date)}</p>
          {gallery.description && <p className={cn('mt-4', coreUi.muted)}>{gallery.description}</p>}
        </div>
        <div>
          <Link className={coreUi.buttonSecondary} href={href}>
            {button}
          </Link>
        </div>
      </div>
    </div>
  )
}
