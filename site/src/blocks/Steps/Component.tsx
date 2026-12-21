import React from 'react'

import type { StepsBlock as Props } from '@/payload-types'

import { Section } from '../Section'

export const StepsBlockComponent: React.FC<Props> = ({ heading, subheading, anchor, steps }) => {
  // h3 under the section's h2; without a heading the steps are the section's own headings
  const Title = heading ? 'h3' : 'h2'
  return (
    <Section anchor={anchor} heading={heading} subheading={subheading}>
      <ol className="st-steps">
        {(steps || []).map((step, i) => (
          <li key={step.id ?? i}>
            <span aria-hidden="true" className="st-step-n">
              {i + 1}
            </span>
            <Title>{step.title}</Title>
            <p>{step.body}</p>
          </li>
        ))}
      </ol>
    </Section>
  )
}
