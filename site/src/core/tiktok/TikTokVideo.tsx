'use client'

import NextImage from 'next/image'
import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'

import { coreUi } from '@/core.ui'

import { cn } from '../cn'
import { PlatformIcon } from '../PlatformIcon'
import type { TikTokCard } from './data'
import { tiktokPlayerUrl } from './links'

export type TikTokVideoClasses = {
  /** The card's frame (default: the design's media frame) */
  frame?: string
  /** The round play button */
  play?: string
  /** The words along the card's foot: the title (without a cover), the account and TikTok's mark */
  caption?: string
}

/**
 * TikTok's player over the page, as a feed's videos usually open: portrait, as tall as the screen
 * allows below its close button, closed by the button, Escape or a click outside it (which stops
 * the video). Focus starts on the close button and goes back to the card that opened it.
 */
function PlayerDialog({ video, onClose }: { video: TikTokCard; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current
    if (el && !el.open) el.showModal()
  }, [])
  return (
    <dialog
      aria-label={video.title}
      className="m-auto overflow-visible bg-transparent p-0 backdrop:bg-black/85"
      onClick={(event) => event.target === dialog.current && dialog.current?.close()}
      onClose={onClose}
      ref={dialog}
    >
      {/* The close button first: the dialog gives it focus, so Escape and Tab stay on this page
          rather than inside TikTok's player, and it sits above the player on any screen */}
      <div className="flex justify-end">
        <button
          aria-label="Close video"
          className="flex size-10 cursor-pointer items-center justify-center text-white"
          onClick={() => dialog.current?.close()}
          type="button"
        >
          <X aria-hidden size={28} strokeWidth={1.5} />
        </button>
      </div>
      <div className="relative aspect-[9/16] h-[min(calc(100dvh-4rem),760px,calc((100vw-2rem)*16/9))] bg-black">
        <iframe
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
          src={tiktokPlayerUrl(video.videoId, { autoplay: true })}
          title={video.title}
        />
      </div>
    </dialog>
  )
}

/**
 * One TikTok video as a card, 3 by 4 as the old Trustindex feed's: its cover photo (or, without
 * one, its title on the frame's background), a play button and the account's name. Pressing it
 * opens TikTok's player over the page, which only then loads, as YouTube's does (src/core/video):
 * it is about 1.2MB and 40 requests, shows TikTok's own cookie notice and sets TikTok's cookies,
 * so a page of cards loads nothing from TikTok until a visitor chooses a video. Never plays by
 * itself.
 */
export function TikTokVideo({
  video,
  className,
  classes = {},
}: {
  video: TikTokCard
  className?: string
  classes?: TikTokVideoClasses
}) {
  const [playing, setPlaying] = useState(false)
  const { cover } = video
  return (
    <div
      className={cn(
        'relative aspect-[3/4] w-full overflow-hidden',
        classes.frame ?? coreUi.mediaFrame,
        className,
      )}
    >
      <button
        aria-haspopup="dialog"
        aria-label={`Play video: ${video.title}`}
        className="group absolute inset-0 h-full w-full cursor-pointer"
        onClick={() => setPlaying(true)}
        type="button"
      >
        {cover ? (
          <NextImage
            alt=""
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            fill
            sizes="(min-width: 768px) 320px, 80vw"
            src={cover.url}
          />
        ) : (
          <PlatformIcon className="absolute right-4 top-4 size-6 opacity-70" icon="tiktok" />
        )}
        <span
          aria-hidden="true"
          className={cn(
            'absolute left-1/2 top-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full shadow-lg transition-transform group-hover:scale-110',
            classes.play ?? coreUi.playButton,
          )}
        >
          <Play className="ml-0.5" fill="currentColor" size={22} />
        </span>
        <span
          aria-hidden="true"
          className={cn(
            'absolute inset-x-0 bottom-0 flex flex-col gap-2 px-4 pb-4 pt-12 text-left text-sm text-white',
            classes.caption ?? 'bg-gradient-to-t from-black/80 to-transparent font-semibold',
          )}
        >
          {!cover && <span className="text-base leading-snug">{video.title}</span>}
          <span className="flex items-center justify-between gap-2">
            <span className="truncate">{video.handle}</span>
            {cover && <PlatformIcon className="size-4 shrink-0" icon="tiktok" />}
          </span>
        </span>
      </button>
      {playing && <PlayerDialog onClose={() => setPlaying(false)} video={video} />}
    </div>
  )
}

export type TikTokTrackClasses = TikTokVideoClasses & {
  /** The previous and next buttons */
  button?: string
}

/**
 * The videos in a row that scrolls sideways (snapping to each card, by touch, trackpad, keyboard or
 * the previous and next buttons), as TikTok feeds usually are.
 */
export function TikTokTrack({
  videos,
  classes = {},
}: {
  videos: TikTokCard[]
  classes?: TikTokTrackClasses
}) {
  const track = useRef<HTMLDivElement>(null)
  const scroll = (direction: -1 | 1) => {
    const el = track.current
    const card = el?.firstElementChild as HTMLElement | null
    if (!el || !card) return
    el.scrollBy({ left: direction * (card.offsetWidth + 20), behavior: 'smooth' })
  }
  const button =
    classes.button ??
    'flex size-11 items-center justify-center border border-current transition-colors hover:bg-foreground hover:text-background'

  return (
    <div>
      {videos.length > 1 && (
        <div className="mb-5 flex justify-end gap-2.5">
          <button
            aria-label="Previous videos"
            className={button}
            onClick={() => scroll(-1)}
            type="button"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            aria-label="Next videos"
            className={button}
            onClick={() => scroll(1)}
            type="button"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      )}
      <div
        aria-label="TikTok videos, scrolls sideways"
        className="grid snap-x snap-mandatory auto-cols-[min(320px,80%)] grid-flow-col gap-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        ref={track}
        role="region"
        tabIndex={0}
      >
        {videos.map((video) => (
          <TikTokVideo className="snap-start" classes={classes} key={video.id} video={video} />
        ))}
      </div>
    </div>
  )
}
