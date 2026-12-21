import type { Block } from 'payload'

import { faqPlaces } from '@/collections/FAQs'
import { appSectionBlock } from '@/blocks/AppSection/config'
import { roadmapBlock } from '@/blocks/Roadmap/config'
import { faqBlock } from '@/core/faqs/block'
import { hideSectionField, sectionHeaderFields } from '@/fields/section'

// The block library for Pages, rendered by RenderBlocks.tsx. Only the core's FAQ section for now:
// Scalir's own sections are added in later tasks. Built per collection so the FAQ section knows
// which kind of page it is on.
export const layoutBlocks = (collection: (typeof faqPlaces)[number]): Block[] => [
  faqBlock({
    collection,
    placesIn: faqPlaces,
    header: [hideSectionField, ...sectionHeaderFields()],
  }),
  appSectionBlock,
  roadmapBlock,
]
