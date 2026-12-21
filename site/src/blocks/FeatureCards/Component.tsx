import React from 'react'

import { Icon } from '@/components/Icon'
import RichText from '@/components/RichText'
import type { FeatureCardsBlock as Props } from '@/payload-types'

import { Section } from '../Section'

export const FeatureCardsBlockComponent: React.FC<Props> = ({
  heading,
  subheading,
  anchor,
  cards,
}) => {
  const Title = heading ? 'h3' : 'h2'
  return (
    <Section anchor={anchor} heading={heading} subheading={subheading}>
      <div className="st-features">
        {(cards || []).map((card, i) => (
          <div className="st-feature" key={card.id ?? i}>
            {card.icon && <Icon className="st-feature-icon" name={card.icon} />}
            <Title>{card.title}</Title>
            <RichText className="st-feature-body" data={card.body} />
          </div>
        ))}
      </div>
    </Section>
  )
}
