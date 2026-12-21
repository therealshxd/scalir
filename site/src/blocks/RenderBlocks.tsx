import React, { Fragment } from 'react'

import type { Page } from '@/payload-types'

import { AppSectionBlockComponent } from './AppSection/Component'
import { FAQBlockComponent } from './FAQ/Component'
import { RoadmapBlockComponent } from './Roadmap/Component'

const blockComponents = {
  faq: FAQBlockComponent,
  appSection: AppSectionBlockComponent,
  roadmap: RoadmapBlockComponent,
}

export const RenderBlocks: React.FC<{ blocks?: Page['layout'] | null }> = ({ blocks }) => {
  if (!blocks?.length) return null

  return (
    <Fragment>
      {blocks.map((block, index) => {
        if (block.hideSection) return null
        const Block = blockComponents[block.blockType] as React.FC<typeof block> | undefined
        if (!Block) return null
        return <Block key={block.id ?? index} {...block} />
      })}
    </Fragment>
  )
}
