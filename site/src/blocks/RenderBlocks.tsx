import React, { Fragment } from 'react'

import type { Page } from '@/payload-types'

import { FAQBlockComponent } from './FAQ/Component'

const blockComponents = {
  faq: FAQBlockComponent,
}

/** The page the sections sit on: its breadcrumb label and path (for the Page intro section). */
export type RenderedPage = { breadcrumb?: string | null; path: string }

export const RenderBlocks: React.FC<{
  blocks?: Page['layout'] | null
  page?: RenderedPage
}> = ({ blocks }) => {
  if (!blocks?.length) return null

  return (
    <Fragment>
      {blocks.map((block, index) => {
        if (block.hideSection) return null
        const Block = blockComponents[block.blockType]
        if (!Block) return null
        return <Block key={block.id ?? index} {...block} />
      })}
    </Fragment>
  )
}
