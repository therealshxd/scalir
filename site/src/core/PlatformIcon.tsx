import { Globe, Link2, Music, Ticket } from 'lucide-react'
import React from 'react'

import { brandPaths, type BrandMark, type GenericMark, wordmarkFrames } from './platforms'
import { cn } from './cn'

const generic = { globe: Globe, link: Link2, music: Music, ticket: Ticket }

/** A platform's mark in the current text colour (see src/core/platforms.ts). */
export function PlatformIcon({
  icon,
  className,
}: {
  icon: BrandMark | GenericMark
  className?: string
}) {
  if (icon in generic) {
    const Icon = generic[icon as GenericMark]
    return <Icon aria-hidden="true" className={cn('size-5', className)} />
  }
  const frame = wordmarkFrames[icon as BrandMark]
  return (
    <svg
      aria-hidden="true"
      className={cn(frame ? 'h-3 w-auto' : 'size-5', className && !frame && className)}
      fill="currentColor"
      viewBox={frame ?? '0 0 24 24'}
    >
      <path d={brandPaths[icon as BrandMark]} />
    </svg>
  )
}
