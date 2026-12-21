import React from 'react'

import { cn } from '@/utilities/ui'

type SectionProps = {
  heading?: string | null
  subheading?: string | null
  anchor?: string | null
  /** No label column: the body takes the full width (cards, notes) */
  flush?: boolean
  className?: string
  children: React.ReactNode
}

/**
 * The page as a ledger: a hairline, the section's heading in a 28% label column, then its body.
 * Every section heading is an h2 (the h1 belongs to the page intro).
 */
export const Section: React.FC<SectionProps> = ({
  heading,
  subheading,
  anchor,
  flush,
  className,
  children,
}) => {
  const hasLabel = Boolean(heading || subheading)
  return (
    <section
      className={cn('st-section', (flush || !hasLabel) && 'st-section--flush', className)}
      id={anchor || undefined}
    >
      {hasLabel && !flush && (
        <div className="st-label">
          {heading && <h2>{heading}</h2>}
          {subheading && <p>{subheading}</p>}
        </div>
      )}
      <div className="st-body">
        {hasLabel && flush && (
          <div className="st-label st-label--above">
            {heading && <h2>{heading}</h2>}
            {subheading && <p>{subheading}</p>}
          </div>
        )}
        {children}
      </div>
    </section>
  )
}
