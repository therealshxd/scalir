import React, { Fragment } from 'react'

import type { Page } from '@/payload-types'

import { FAQBlockComponent } from './FAQ/Component'

const blockComponents = {
  faq: FAQBlockComponent,
}

export const RenderBlocks: React.FC<{ blocks?: Page['layout'] | null }> = ({ blocks }) => {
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
