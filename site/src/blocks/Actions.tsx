import React from 'react'

import { linkHref } from '@/components/Link'
import { cn } from '@/utilities/ui'

import { SiteLink } from './SiteLink'

type Action = { link?: Parameters<typeof SiteLink>[0]['link']; style?: 'primary' | 'secondary' | null; id?: string | null }

/** The optional call-to-action buttons of a section (the `links` field). */
export const Actions: React.FC<{ links?: Action[] | null; className?: string }> = ({ links, className }) => {
  const items = (links || []).filter((item) => item.link && linkHref(item.link))
  if (!items.length) return null
  return (
    <div className={cn('st-actions', className)}>
      {items.map((item, i) => (
        <SiteLink
          className={cn('st-btn', item.style === 'secondary' ? 'st-btn--secondary' : 'st-btn--primary')}
          key={item.id ?? i}
          link={item.link}
        />
      ))}
    </div>
  )
}
