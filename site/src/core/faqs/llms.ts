import type { CollectionSlug, Payload } from 'payload'

import { lexicalText } from '../lexicalText'
import type { LlmsSection } from '../seo/content'

const oneLine = (s?: string | null) => (s || '').replace(/\s*\n\s*/g, ' ').trim()

/** Every published FAQ, for llms.txt (a site adds it in `extraLlmsSections`). */
export async function faqLlmsSection(payload: Payload, heading = 'FAQs'): Promise<LlmsSection[]> {
  const { docs } = await payload.find({
    collection: 'faqs' as CollectionSlug,
    depth: 0,
    limit: 200,
    overrideAccess: false,
    pagination: false,
    sort: '_order',
  })
  const lines = (docs as unknown as { question: string; answer: unknown }[])
    .map((f) => `- ${oneLine(f.question)} ${oneLine(lexicalText(f.answer))}`)
    .filter((line) => line.length > 3)
  return lines.length ? [{ heading, lines }] : []
}
