'use client'

import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import NextImage from 'next/image'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import { coreUi } from '@/core.ui'

import { cn } from '../cn'
import { VideoPlayer } from '../video/VideoPlayer'
import { isPlayable, isPortrait, type Video } from '../video/videos'
import type { PhotoItem } from './items'

export type { PhotoItem } from './items'

/**
 * Full-screen photo viewer from the design's gallery: arrows, Escape to close, a counter. Focus
 * moves to the close button on open and back to the photo that opened it on close.
 */
export function Lightbox({
  items,
  index,
  onChange,
  onClose,
}: {
  items: PhotoItem[]
  index: number
  onChange: (index: number) => void
  onClose: () => void
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const count = items.length
  const go = useCallback(
    (step: number) => onChange((index + step + count) % count),
    [index, count, onChange],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (count > 1 && e.key === 'ArrowRight') go(1)
      if (count > 1 && e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [count, go, onClose])

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
      opener?.focus()
    }
  }, [])

  const item = items[index]
  if (!item) return null
  // The neighbours load in the background so the arrows feel instant
  const neighbours =
    count > 1 ? [items[(index + 1) % count], items[(index - 1 + count) % count]] : []

  return (
    <div
      aria-label="Photo viewer"
      aria-modal="true"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-background/95 p-4"
      role="dialog"
    >
      <NextImage
        alt={item.alt}
        className="h-auto max-h-[85vh] w-auto max-w-full rounded-sm object-contain"
        height={item.height}
        key={item.id}
        sizes="100vw"
        src={item.src}
        width={item.width}
      />
      {neighbours.map(
        (n) =>
          n && (
            <NextImage
              alt=""
              aria-hidden="true"
              className="hidden"
              height={n.height}
              key={`pre-${n.id}`}
              loading="eager"
              sizes="100vw"
              src={n.src}
              width={n.width}
            />
          ),
      )}
      <button
        aria-label="Close"
        className="absolute right-4 top-4 flex size-12 items-center justify-center hover:text-primary"
        onClick={onClose}
        ref={closeRef}
        type="button"
      >
        <X className="size-8" />
      </button>
      {count > 1 && (
        <>
          <button
            aria-label="Previous photo"
            className="absolute left-2 flex size-12 items-center justify-center hover:text-primary"
            onClick={() => go(-1)}
            type="button"
          >
            <ChevronLeft className="size-10" />
          </button>
          <button
            aria-label="Next photo"
            className="absolute right-2 flex size-12 items-center justify-center hover:text-primary"
            onClick={() => go(1)}
            type="button"
          >
            <ChevronRight className="size-10" />
          </button>
          <p className={cn('absolute bottom-6', coreUi.eyebrow, coreUi.muted)}>
            {index + 1} / {count}
          </p>
        </>
      )}
    </div>
  )
}

/**
 * A photo grid: square photos, the first spanning two columns and two rows, each opening the
 * lightbox. Videos sit right after the first photo, a portrait clip as a tile two rows tall and a
 * landscape one two columns wide. Never wrap it in an animation that hides it until scrolled to. Photos
 * lazy load, and Next serves each at the size its column needs.
 */
export function PhotoGrid({ items, videos }: { items: PhotoItem[]; videos?: Video[] | null }) {
  const [open, setOpen] = useState<number | null>(null)
  const clips = (videos ?? []).filter(isPlayable)
  return (
    <>
      <div className="grid grid-flow-dense grid-cols-2 gap-2 md:grid-cols-3 md:gap-4">
        {items.map((item, i) => (
          <React.Fragment key={item.id}>
            <button
              aria-label={`Open photo: ${item.alt}`}
              className={cn(
                'group relative aspect-square overflow-hidden rounded-sm',
                i === 0 && 'col-span-2 row-span-2',
              )}
              onClick={() => setOpen(i)}
              type="button"
            >
              <NextImage
                alt={item.alt}
                className="object-cover transition-transform duration-700 group-hover:scale-105"
                fill
                sizes={i === 0 ? '(min-width: 768px) 66vw, 100vw' : '(min-width: 768px) 33vw, 50vw'}
                src={item.src}
                style={item.position ? { objectPosition: item.position } : undefined}
              />
            </button>
            {i === 0 &&
              clips.map((video, v) => (
                <VideoPlayer
                  className={isPortrait(video) ? 'row-span-2' : 'col-span-2'}
                  fill={isPortrait(video)}
                  key={video.id ?? `video-${v}`}
                  video={video}
                />
              ))}
          </React.Fragment>
        ))}
      </div>
      {open !== null && (
        <Lightbox index={open} items={items} onChange={setOpen} onClose={() => setOpen(null)} />
      )}
    </>
  )
}

/** One image (an event poster) that opens full size in the lightbox. */
export function ZoomableImage({
  item,
  label,
  className,
  sizes,
}: {
  item: PhotoItem
  label: string
  className?: string
  sizes?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        aria-label={label}
        className={cn('group block overflow-hidden rounded-sm', className)}
        onClick={() => setOpen(true)}
        type="button"
      >
        <NextImage
          alt={item.alt}
          className="h-auto w-full transition-transform duration-700 group-hover:scale-105"
          height={item.height}
          sizes={sizes}
          src={item.src}
          width={item.width}
        />
      </button>
      {open && (
        <Lightbox index={0} items={[item]} onChange={() => {}} onClose={() => setOpen(false)} />
      )}
    </>
  )
}
