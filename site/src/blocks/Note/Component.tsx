import { Info, TriangleAlert } from 'lucide-react'
import React from 'react'

import RichText from '@/components/RichText'
import type { NoteBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/ui'

import { Section } from '../Section'

export const NoteBlockComponent: React.FC<Props> = ({ anchor, body, tone }) => {
  const warning = tone === 'warning'
  const Mark = warning ? TriangleAlert : Info
  return (
    <Section anchor={anchor} flush>
      <div className={cn('st-note', warning && 'st-note--warning')}>
        <Mark aria-hidden="true" className="st-icon" />
        <RichText data={body} />
      </div>
    </Section>
  )
}
