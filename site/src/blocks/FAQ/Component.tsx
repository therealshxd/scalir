import React from 'react'

import { SectionHeader } from '@/components/SectionHeader'
import { FAQList, publishedFaqs } from '@/core/faqs/FAQSection'
import type { FAQBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/ui'

// The chosen questions, in the order chosen (the core's FAQList: native <details>, no JavaScript,
// answers in the page for search engines). The page's FAQPage structured data comes from the page
// route (`FAQPageJsonLd`).
export const FAQBlockComponent: React.FC<Props> = async ({
  questions,
  openFirst,
  anchor,
  eyebrow,
  eyebrowAccent,
  heading,
  description,
}) => {
  if (!(await publishedFaqs(questions)).length) return null
  const header = { eyebrow, eyebrowAccent, heading, description }
  const hasHeader = Boolean(eyebrow || heading || description)

  return (
    <section className="services-section" id={anchor || undefined}>
      <div className="site-container">
        {hasHeader && <SectionHeader {...header} />}
        <div className={cn(hasHeader && (description ? 'mt-9' : 'mt-8'))}>
          {/* Questions sit under the section heading; with none they are the section's headings */}
          <FAQList
            headingLevel={heading ? 'h3' : 'h2'}
            openFirst={openFirst}
            questions={questions}
          />
        </div>
      </div>
    </section>
  )
}
