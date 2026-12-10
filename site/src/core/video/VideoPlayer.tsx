'use client'

import { Play } from 'lucide-react'
import React, { useState } from 'react'

import { coreUi } from '@/core.ui'

import { cn } from '../cn'
import { loaded, mediaUrl } from '../media'
import { isPlayable, type Video } from './videos'
import { youtubeId } from './youtube'

/**
 * One video, played only when someone presses play, never on its own and never muted-looping
 * (CLAUDE.md design rules). An uploaded file streams from Media and takes its shape from its
 * poster; a YouTube link shows its thumbnail and loads the youtube-nocookie.com player on play, so
 * the page sets no cookies and needs no consent. Drawn with `coreUi.mediaFrame`, `playButton` and
 * `mediaCaption`.
 */
export function VideoPlayer({
  video,
  className,
  fill,
}: {
  video: Video
  className?: string
  /** Fill the space it's given (a gallery tile), cropping to fit, instead of keeping its shape */
  fill?: boolean
}) {
  const [playing, setPlaying] = useState(false)

  if (video.source === 'upload') {
    const file = loaded(video.file)
    if (!file) return null
    const poster = loaded(video.poster)
    const ratio = poster?.width && poster?.height ? `${poster.width} / ${poster.height}` : '16 / 9'
    return (
      <div
        className={cn('overflow-hidden', coreUi.mediaFrame, className)}
        style={fill ? undefined : { aspectRatio: ratio }}
      >
        <video
          aria-label={video.title}
          className="h-full w-full object-cover"
          controls
          playsInline
          poster={poster ? mediaUrl(poster.url, poster.updatedAt) : undefined}
          preload="none"
        >
          <source src={mediaUrl(file.url)} type={file.mimeType ?? 'video/mp4'} />
        </video>
      </div>
    )
  }

  const id = youtubeId(video.url)
  if (!id) return null
  return (
    <div className={cn('relative aspect-video overflow-hidden', coreUi.mediaFrame, className)}>
      {playing ? (
        <iframe
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          title={video.title}
        />
      ) : (
        <button
          aria-label={`Play video: ${video.title}`}
          className="group absolute inset-0 h-full w-full"
          onClick={() => setPlaying(true)}
          type="button"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own thumbnail, not a site upload */}
          <img
            alt=""
            className="h-full w-full object-cover opacity-80 transition-opacity group-hover:opacity-100"
            loading="lazy"
            src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <span
              className={cn(
                'flex size-16 items-center justify-center rounded-full transition-transform group-hover:scale-110',
                coreUi.playButton,
              )}
            >
              <Play className="ml-1 size-7" fill="currentColor" />
            </span>
          </span>
          <span className={cn('absolute inset-x-0 bottom-0 p-4 text-left', coreUi.mediaCaption)}>
            {video.title}
          </span>
        </button>
      )}
    </div>
  )
}

/** A list of videos (an event's, an artist's), three across on wide screens. */
export function VideoGrid({ videos }: { videos: Video[] | null | undefined }) {
  const playable = (videos ?? []).filter(isPlayable)
  if (!playable.length) return null
  return (
    <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {playable.map((video, i) => (
        <VideoPlayer key={video.id ?? i} video={video} />
      ))}
    </div>
  )
}
