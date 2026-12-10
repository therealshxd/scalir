import configPromise from '@payload-config'
import { ChevronDown } from 'lucide-react'
import { draftMode } from 'next/headers'
import { type CollectionSlug, getPayload } from 'payload'
import React, { cache } from 'react'

import RichText from '@/components/RichText'
import { coreUi } from '@/core.ui'

import { cn } from '../cn'
import { lexicalText } from '../lexicalText'
import { JsonLd } from '../seo/JsonLd'

type FAQ = { id: number; question: string; answer: Parameters<typeof RichText>[0]['data'] }

/**
 * A question given to the section directly instead of from the FAQs collection (a shad.agency
 * preview's own questions). A plain-text answer is split into paragraphs at blank lines.
 */
export type FAQItem = {
  id: number | string
  question: string
  answer: string | Parameters<typeof RichText>[0]['data']
}
type Layout = { blockType?: string; questions?: unknown[] | null }[] | null | undefined

const idOf = (q: unknown) => (q && typeof q === 'object' ? (q as { id: number }).id : (q as number))

/**
 * Every published question (drafts too in a preview), keyed by id: one query per request however
 * many FAQ sections a page has (React's `cache`). An FAQ list is short, so loading it whole is
 * cheaper than a query per section.
 */
const allFaqs = cache(async (draft: boolean) => {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'faqs' as CollectionSlug,
    depth: 0,
    draft,
    limit: 1000,
    overrideAccess: draft,
    pagination: false,
  })
  return new Map((docs as unknown as FAQ[]).map((doc) => [doc.id, doc]))
})

async function loadFaqs(ids: number[]) {
  if (!ids.length) return new Map<number, FAQ>()
  const { isEnabled: draft } = await draftMode()
  return allFaqs(draft)
}

/** A section's questions that can be shown, in the order chosen (none: don't show the section). */
export async function publishedFaqs(questions?: unknown[] | null) {
  const ids = (questions ?? []).map(idOf)
  const faqs = await loadFaqs(ids)
  return ids.map((id) => faqs.get(id)).filter((f): f is FAQ => !!f)
}

/**
 * One FAQPage for a page, from all its FAQ sections (each question is on one page only, so nothing
 * is marked up twice across the site). Put it once on any page whose layout can have FAQ sections.
 */
export async function FAQPageJsonLd({ layout }: { layout: Layout }) {
  const ids = [
    ...new Set(
      (layout ?? [])
        .filter((b) => b.blockType === 'faq')
        .flatMap((b) => (b.questions ?? []).map(idOf)),
    ),
  ]
  const faqs = await loadFaqs(ids)
  const entries = ids
    .map((id) => faqs.get(id))
    .filter((f): f is FAQ => !!f)
    .map((f) => ({ question: f.question, answer: lexicalText(f.answer) }))
    .filter((f) => f.question && f.answer)
  if (!entries.length) return null
  return (
    <JsonLd
      data={{
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: entries.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer },
        })),
      }}
    />
  )
}

/**
 * An FAQ section's questions, in the order chosen, as native <details>: they open and close
 * without JavaScript, work with the keyboard and screen readers, and keep their answers in the page
 * for search engines. The site draws the heading; the list uses `coreUi.faq*` classes.
 */
export async function FAQList({
  questions,
  items: given,
  openFirst,
  headingLevel = 'h3',
}: {
  questions?: unknown[] | null
  /** The questions themselves, in order, in place of `questions` (nothing is queried) */
  items?: FAQItem[] | null
  openFirst?: boolean | null
  /** h2 when the section has no heading of its own, so heading levels never skip */
  headingLevel?: 'h2' | 'h3' | 'h4'
}) {
  const items: FAQItem[] = given
    ? given.filter((item) => item.question && item.answer)
    : await publishedFaqs(questions)
  if (!items.length) return null
  const Question = headingLevel
  return (
    <div className={coreUi.faqList}>
      {items.map((item, i) => (
        <details
          className={cn('group', coreUi.faqItem)}
          key={item.id}
          open={!!openFirst && i === 0}
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 [&::-webkit-details-marker]:hidden">
            <Question className={coreUi.faqQuestion}>{item.question}</Question>
            {coreUi.faqSign ? (
              <span aria-hidden="true" className={coreUi.faqSign}>
                <i />
              </span>
            ) : (
              <ChevronDown
                aria-hidden="true"
                className="size-6 shrink-0 transition-transform group-open:rotate-180"
              />
            )}
          </summary>
          {typeof item.answer === 'string' ? (
            <div className={coreUi.faqAnswer}>
              {item.answer
                .split(/\n\s*\n/)
                .map((paragraph) => paragraph.trim())
                .filter(Boolean)
                .map((paragraph, p) => (
                  <p key={p}>{paragraph}</p>
                ))}
            </div>
          ) : (
            <RichText className={coreUi.faqAnswer} data={item.answer} />
          )}
        </details>
      ))}
    </div>
  )
}
