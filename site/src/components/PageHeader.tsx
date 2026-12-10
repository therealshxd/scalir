import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { MediaImage } from '@/components/MediaImage'
import type { Media } from '@/payload-types'
import { cn } from '@/utilities/ui'

/**
 * How pages the core makes (a job's page, a gallery's) open and end in this design: the inner page
 * hero (.page-hero), with the facts card or the photo beside it (core/README.md).
 */
export function PageHeader({
  title,
  intro,
  image,
  eyebrow,
  back,
  aside,
  children,
}: {
  title: string
  intro?: string | null
  image?: Media | number | null
  eyebrow?: string | null
  /** A link back to the listing above the eyebrow, e.g. "All open roles" */
  back?: { href: string; label: string }
  /** Beside the heading on wide screens, e.g. a job's key facts */
  aside?: React.ReactNode
  children?: React.ReactNode
}) {
  const side =
    aside ||
    (image && typeof image === 'object' && (
      <MediaImage
        className="page-image"
        priority
        resource={image}
        sizes="(min-width: 768px) 50vw, 100vw"
      />
    ))
  return (
    <section className="page-hero">
      <div
        className={cn(
          'site-container',
          side &&
            cn('grid items-center gap-10', aside ? 'md:grid-cols-[2fr_1fr]' : 'md:grid-cols-2'),
        )}
      >
        <div>
          {back && (
            <Link className="nav-link inline-flex items-center gap-2" href={back.href}>
              <ArrowLeft size={16} /> {back.label}
            </Link>
          )}
          {eyebrow && <div className={cn('eyebrow text-primary', back && 'mt-6')}>{eyebrow}</div>}
          <h1 className="page-title">{title}</h1>
          {intro && <p className="page-lead">{intro}</p>}
          {children}
        </div>
        {side}
      </div>
    </section>
  )
}

/** Nothing ends this design's pages after the content (the footer follows). */
export function PageEnd() {
  return null
}
