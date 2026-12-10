import React, { Fragment } from 'react'

import type { Props } from './types'

import { VideoPlayer } from '@/core/video/VideoPlayer'

import { ImageMedia } from './ImageMedia'

export const Media: React.FC<Props> = (props) => {
  const { className, htmlElement = 'div', resource } = props

  const isVideo = typeof resource === 'object' && resource?.mimeType?.includes('video')
  const Tag = htmlElement || Fragment

  return (
    <Tag
      {...(htmlElement !== null
        ? {
            className,
          }
        : {})}
    >
      {/* An uploaded video plays only when pressed, never on its own (the core's player) */}
      {isVideo && resource && typeof resource === 'object' ? (
        <VideoPlayer
          className={props.videoClassName}
          video={{ file: resource, source: 'upload', title: resource.alt || 'Video' }}
        />
      ) : (
        <ImageMedia {...props} />
      )}
    </Tag>
  )
}
