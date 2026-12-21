import { ChevronDown } from 'lucide-react'
import React from 'react'

import { linkHref, linkLabel } from '@/components/Link'
import type { CrossLinksBlock as Props } from '@/payload-types'

import { Section } from '../Section'
import { SiteLink } from '../SiteLink'

export const CrossLinksBlockComponent: React.FC<Props> = ({ heading, subheading, anchor, links }) => {
  const items = (links || []).filter((item) => item.link && linkHref(item.link))
  if (!items.length) return null
  return (
    <Section anchor={anchor} heading={heading} subheading={subheading}>
      <ul className="st-xlinks">
        {items.map((item, i) => (
          <li key={item.id ?? i}>
            <SiteLink link={item.link}>
              <b>{linkLabel(item.link!)}</b>
              {item.blurb && <span>{item.blurb}</span>}
              <ChevronDown aria-hidden="true" className="st-icon" />
            </SiteLink>
          </li>
        ))}
      </ul>
    </Section>
  )
}
