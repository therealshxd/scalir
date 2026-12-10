import React from 'react'

import { Lines } from '@/components/Lines'
import { cn } from '@/utilities/ui'

export type SectionHeaderProps = {
  eyebrow?: string | null
  eyebrowAccent?: boolean | null
  heading?: string | null
  description?: string | null
}

export const Eyebrow: React.FC<{
  text?: string | null
  accent?: boolean | null
  className?: string
}> = ({ text, accent, className }) =>
  text ? <div className={cn('eyebrow', accent && 'text-primary', className)}>{text}</div> : null

/**
 * Section opening from the design. `split` puts the description on the right
 * (the home sections); otherwise it sits under the heading.
 */
export const SectionHeader: React.FC<
  SectionHeaderProps & {
    split?: boolean
    headingId?: string
    className?: string
    aside?: React.ReactNode
  }
> = ({ eyebrow, eyebrowAccent, heading, description, split, headingId, className, aside }) => {
  const title = (
    <div>
      <Eyebrow accent={eyebrowAccent} text={eyebrow} />
      {heading && (
        <h2 className="section-heading" id={headingId}>
          <Lines text={heading} />
        </h2>
      )}
    </div>
  )

  if (split) {
    return (
      <div
        className={cn('flex flex-col justify-between gap-5 md:flex-row md:items-end', className)}
      >
        {title}
        {description && <p className="section-description">{description}</p>}
        {aside}
      </div>
    )
  }

  return (
    <div className={className}>
      {title}
      {description && <p className="section-description">{description}</p>}
      {aside}
    </div>
  )
}
