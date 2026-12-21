import type { Block } from 'payload'

import { faqPlaces } from '@/collections/FAQs'
import { appSectionBlock } from '@/blocks/AppSection/config'
import { roadmapBlock } from '@/blocks/Roadmap/config'
import { faqBlock } from '@/core/faqs/block'
import { hideSectionField, sectionHeaderFields } from '@/fields/section'

import { codeBlock } from './Code/config'
import { comparisonBlock } from './Comparison/config'
import { crossLinksBlock } from './CrossLinks/config'
import { downloadCardsBlock } from './DownloadCards/config'
import { factTableBlock } from './FactTable/config'
import { featureCardsBlock } from './FeatureCards/config'
import { formatsBlock } from './Formats/config'
import { noteBlock } from './Note/config'
import { pageIntroBlock } from './PageIntro/config'
import { stepsBlock } from './Steps/config'
import { textBlock } from './Text/config'

// The block library for Pages, rendered by RenderBlocks.tsx: Scalir's content sections and the
// core's FAQ section. Built per collection so the FAQ section knows which kind of page it is on.
export const layoutBlocks = (collection: (typeof faqPlaces)[number]): Block[] => [
  pageIntroBlock,
  textBlock,
  stepsBlock,
  factTableBlock,
  comparisonBlock,
  crossLinksBlock,
  featureCardsBlock,
  noteBlock,
  formatsBlock,
  codeBlock,
  downloadCardsBlock,
  faqBlock({
    collection,
    placesIn: faqPlaces,
    header: [hideSectionField, ...sectionHeaderFields()],
  }),
  appSectionBlock,
  roadmapBlock,
]
