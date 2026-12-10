import NextImage from 'next/image'
import React from 'react'

import type { Media } from '@/payload-types'
import { getMediaUrl } from '@/utilities/getMediaUrl'

type Props = {
  resource?: Media | number | string | null
  className?: string
  alt?: string
  sizes?: string
  /** The page's main image (hero): preloaded and fetched first */
  priority?: boolean
  /** Load straight away without preloading (small above-the-fold images, e.g. the logo) */
  eager?: boolean
  /** Image quality (60, 75 or 100; next.config.ts `images.qualities`), default 75 */
  quality?: 60 | 75 | 100
  fill?: boolean
  /** Off where the CSS positions the image itself (the home hero). */
  useFocalPoint?: boolean
  /** Rendered when there is no usable image */
  fallback?: React.ReactNode
}

/**
 * A Payload upload as a Next.js image. Uses the editor's alt text and focal
 * point (so cropped photos keep the subject in frame).
 */
export const MediaImage: React.FC<Props> = ({
  resource,
  className,
  alt,
  sizes = '100vw',
  priority,
  eager,
  quality,
  fill,
  useFocalPoint = true,
  fallback = null,
}) => {
  if (!resource || typeof resource !== 'object' || !resource.url) return <>{fallback}</>

  const { focalX, focalY, width, height, updatedAt, url } = resource
  const objectPosition =
    useFocalPoint && typeof focalX === 'number' && typeof focalY === 'number'
      ? `${focalX}% ${focalY}%`
      : undefined

  return (
    <NextImage
      alt={alt ?? resource.alt ?? ''}
      className={className}
      fill={fill}
      height={fill ? undefined : (height ?? undefined)}
      // Next 16 replaced `priority` with `preload`; fetchPriority makes the
      // browser fetch the hero ahead of everything else
      preload={priority}
      quality={quality}
      fetchPriority={priority ? 'high' : undefined}
      loading={priority || eager ? 'eager' : undefined}
      sizes={sizes}
      src={getMediaUrl(url, updatedAt)}
      style={objectPosition ? { objectPosition } : undefined}
      width={fill ? undefined : (width ?? undefined)}
    />
  )
}
