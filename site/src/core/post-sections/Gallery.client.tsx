'use client'

import NextImage from 'next/image'
import React, { useState } from 'react'

import { Lightbox } from '../photos/PhotoGrid'
import type { PhotoItem } from '../photos/items'

/**
 * The Gallery section's grid: square tiles (cropped round each photo's focal point), each opening
 * the core's full-screen Lightbox at that photo. Two across on a phone, the editor's choice from
 * a tablet up.
 */
export function GalleryGrid({
  items,
  captions,
  columns,
  openLabel,
}: {
  items: PhotoItem[]
  /** Read out on each picture: {n} and {total} become its place */
  openLabel: string
  captions: (string | null)[]
  columns: '2' | '3' | '4'
}) {
  const [open, setOpen] = useState<number | null>(null)
  const across = Number(columns)
  return (
    <>
      <ul className={`ps-gallery__grid ps-gallery__grid--${columns}`}>
        {items.map((item, i) => (
          <li key={item.id}>
            <figure>
              <button
                aria-label={`${openLabel.replace('{n}', String(i + 1)).replace('{total}', String(items.length))}${item.alt ? `: ${item.alt}` : ''}`}
                className="ps-gallery__tile"
                onClick={() => setOpen(i)}
                type="button"
              >
                <NextImage
                  alt={item.alt}
                  fill
                  sizes={`(min-width: 64rem) ${Math.round(48 / across)}rem, 50vw`}
                  src={item.src}
                  style={item.position ? { objectPosition: item.position } : undefined}
                />
              </button>
              {captions[i] && <figcaption className="ps-caption">{captions[i]}</figcaption>}
            </figure>
          </li>
        ))}
      </ul>
      {open !== null && (
        <Lightbox index={open} items={items} onChange={setOpen} onClose={() => setOpen(null)} />
      )}
    </>
  )
}
