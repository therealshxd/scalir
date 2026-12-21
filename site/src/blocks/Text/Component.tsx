import React from 'react'

import { MediaImage } from '@/components/MediaImage'
import RichText from '@/components/RichText'
import type { TextBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/ui'

import { Actions } from '../Actions'
import { Section } from '../Section'

export const TextBlockComponent: React.FC<Props> = ({
  heading,
  subheading,
  anchor,
  badge,
  body,
  links,
  image,
  imageSide,
  caption,
}) => {
  const hasImage = Boolean(image && typeof image === 'object')
  return (
    <Section anchor={anchor} heading={heading} subheading={subheading}>
      <div className={cn(hasImage && 'st-text-split', hasImage && imageSide === 'left' && 'st-text-split--left')}>
        <div>
          {badge && <span className="st-badge st-badge--ok st-text-badge">{badge}</span>}
          <RichText className="st-prose" data={body} />
          <Actions links={links} />
        </div>
        {hasImage && (
          <figure className="st-figure">
            <MediaImage className="st-shot" resource={image} sizes="(min-width: 1024px) 40vw, 100vw" />
            {caption && <figcaption>{caption}</figcaption>}
          </figure>
        )}
      </div>
    </Section>
  )
}
