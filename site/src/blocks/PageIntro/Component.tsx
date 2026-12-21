import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import React from 'react'

import RichText from '@/components/RichText'
import type { PageIntroBlock as Props } from '@/payload-types'

import { Actions } from '../Actions'
import { cn } from '@/utilities/ui'

import type { BlockPage } from '../types'

const isHomePath = (path?: string | null) => path === '/' || path === 'home' || path === ''

/**
 * The only h1 on the page, with its lead text and the breadcrumb trail (Home › the page's
 * breadcrumb label). No trail on the home page, or when the page has no breadcrumb label.
 */
export const PageIntroComponent: React.FC<Props & { page?: BlockPage }> = ({
  heading,
  lead,
  links,
  showBreadcrumb,
  headingSize,
  page,
}) => {
  const crumb = page?.breadcrumb?.trim()
  const showTrail = showBreadcrumb !== false && Boolean(crumb) && !isHomePath(page?.path)

  return (
    <section className={cn('st-intro', headingSize === 'large' && 'st-intro--large')}>
      {showTrail && (
        <nav aria-label="Breadcrumb" className="st-crumbs">
          <Link href="/">Home</Link>
          <ChevronDown aria-hidden="true" className="st-icon" />
          <span aria-current="page">{crumb}</span>
        </nav>
      )}
      <div className="st-intro-grid">
        <h1>{heading}</h1>
        {(lead || links?.length) && (
          <div>
            {lead && <RichText className="st-lead" data={lead} />}
            <Actions links={links} />
          </div>
        )}
      </div>
    </section>
  )
}
