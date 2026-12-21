import React from 'react'

import { FAQList, publishedFaqs } from '@/core/faqs/FAQSection'
import type { FAQBlock as Props } from '@/payload-types'

import { Section } from '../Section'

// The chosen questions, in the order chosen (the core's FAQList: native <details>, no JavaScript,
// answers in the page for search engines). The page's FAQPage structured data comes from the page
// route (`FAQPageJsonLd`).
export const FAQBlockComponent: React.FC<Props> = async ({
  questions,
  openFirst,
  anchor,
  heading,
  description,
}) => {
  if (!(await publishedFaqs(questions)).length) return null

  return (
    <Section anchor={anchor} heading={heading} subheading={description}>
      {/* Questions sit under the section heading; with none they are the section's headings */}
      <FAQList headingLevel={heading ? 'h3' : 'h2'} openFirst={openFirst} questions={questions} />
    </Section>
  )
}
