import { Download } from 'lucide-react'
import React from 'react'

import { linkHref } from '@/components/Link'
import type { DownloadCardsBlock as Props } from '@/payload-types'

import { Section } from '../Section'
import { SiteLink } from '../SiteLink'

export const DownloadCardsBlockComponent: React.FC<Props> = ({
  heading,
  subheading,
  anchor,
  cards,
}) => {
  const Title = heading ? 'h3' : 'h2'
  return (
    <Section anchor={anchor} flush heading={heading} subheading={subheading}>
      <div className="st-downloads">
        {(cards || []).map((card, i) => (
          <div className="st-download" key={card.id ?? i}>
            {card.badge && <span className="st-badge st-badge--ok st-download-badge">{card.badge}</span>}
            <Title>{card.platform}</Title>
            <p>{card.label}</p>
            {card.filePattern && <p className="st-muted st-small">{card.filePattern}</p>}
            {card.note && <p className="st-muted st-small">{card.note}</p>}
            {card.link && linkHref(card.link) && (
              <SiteLink className="st-btn st-btn--primary" link={card.link}>
                <Download aria-hidden="true" className="st-icon" />
                {card.link.label}
              </SiteLink>
            )}
          </div>
        ))}
      </div>
    </Section>
  )
}
