import React, { Fragment } from 'react'

import type { Page } from '@/payload-types'

import { AppSectionBlockComponent } from './AppSection/Component'
import { CodeBlockComponent } from './Code/Component'
import { ComparisonBlockComponent } from './Comparison/Component'
import { CrossLinksBlockComponent } from './CrossLinks/Component'
import { DownloadCardsBlockComponent } from './DownloadCards/Component'
import { FactTableBlockComponent } from './FactTable/Component'
import { FAQBlockComponent } from './FAQ/Component'
import { FeatureCardsBlockComponent } from './FeatureCards/Component'
import { FormatsBlockComponent } from './Formats/Component'
import { NoteBlockComponent } from './Note/Component'
import { PageIntroComponent } from './PageIntro/Component'
import { RoadmapBlockComponent } from './Roadmap/Component'
import { StepsBlockComponent } from './Steps/Component'
import { TextBlockComponent } from './Text/Component'
import type { BlockPage } from './types'

/** The page the sections sit on: its breadcrumb label and path (for the Page intro section). */
export type RenderedPage = { breadcrumb?: string | null; path: string }

// Every section component also receives `page` (the label and path of the page it is on)
const blockComponents = {
  code: CodeBlockComponent,
  comparison: ComparisonBlockComponent,
  crossLinks: CrossLinksBlockComponent,
  downloadCards: DownloadCardsBlockComponent,
  factTable: FactTableBlockComponent,
  faq: FAQBlockComponent,
  featureCards: FeatureCardsBlockComponent,
  formats: FormatsBlockComponent,
  note: NoteBlockComponent,
  pageIntro: PageIntroComponent,
  steps: StepsBlockComponent,
  text: TextBlockComponent,
  appSection: AppSectionBlockComponent,
  roadmap: RoadmapBlockComponent,
}

// These set their own width; every other section is centred in the page's column here
const ownWidth = new Set<string>(['appSection', 'faq', 'roadmap'])

export const RenderBlocks: React.FC<{ blocks?: Page['layout'] | null; page?: RenderedPage }> = ({
  blocks,
  page,
}) => {
  if (!blocks?.length) return null

  return (
    <Fragment>
      {blocks.map((block, index) => {
        if (block.hideSection && block.blockType !== 'pageIntro') return null
        const Block = blockComponents[block.blockType] as
          React.ComponentType<typeof block & { page?: BlockPage }> | undefined
        if (!Block) return null
        const section = <Block {...block} page={page} />
        return ownWidth.has(block.blockType) ? (
          <Fragment key={block.id ?? index}>{section}</Fragment>
        ) : (
          <div className="st-wrap" key={block.id ?? index}>
            {section}
          </div>
        )
      })}
    </Fragment>
  )
}
