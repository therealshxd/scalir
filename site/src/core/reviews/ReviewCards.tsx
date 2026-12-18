'use client'

import React, { useEffect, useId, useRef, useState } from 'react'

import { askForReviews } from './ask'
import { GooglePanel, type PanelKey, reviewsLink } from './GooglePanel'
import type { PlaceReview, PlaceReviews } from './place'

// The business's Google rating and reviews as cards in the site's design (Places API, through
// /next/place-reviews). Each look is one Google counts, so they're asked for only as the cards come
// near the screen, once for all the pages of a visit (./ask.ts). When they can't be had, Google's
// own panel takes their place; without its key, the link to the reviews. Styled by the site through
// the `gr-*` classes (./reviews.css has plain defaults).

export type CardWording = {
  /** "{count} reviews on" before Google's logo */
  count: string
  more: string
  less: string
  /** The link to each review on Google Maps */
  view: string
  /** How the reviews are filtered and ordered, which Google's terms ask for */
  note: string
  /** The link to all of them */
  all: string
}

const PLACES = 5

const Stars: React.FC<{ rating: number }> = ({ rating }) => (
  <span aria-label={`${rating} out of 5 stars`} className="gr-stars" role="img">
    {'★'.repeat(Math.round(rating))}
    {'☆'.repeat(5 - Math.round(rating))}
  </span>
)

const Card: React.FC<{ review: PlaceReview; wording: CardWording }> = ({ review, wording }) => {
  const { author } = review
  const id = useId()
  const words = useRef<HTMLParagraphElement>(null)
  const [open, setOpen] = useState(false)
  const [long, setLong] = useState(false)

  // "Read more" only where the words are really cut short, which changes with the card's width
  useEffect(() => {
    const text = words.current
    if (!text || open) return
    const measure = () => setLong(text.scrollHeight > text.clientHeight + 2)
    const watch = new ResizeObserver(measure)
    watch.observe(text)
    return () => watch.disconnect()
  }, [open])

  return (
    <li className="gr-card">
      <Stars rating={review.rating} />
      <blockquote>
        <p className={open ? 'gr-words gr-open' : 'gr-words'} id={id} ref={words}>
          {review.text}
        </p>
      </blockquote>
      {(long || open) && (
        <button
          aria-controls={id}
          aria-expanded={open}
          className="gr-more"
          onClick={() => setOpen(!open)}
          type="button"
        >
          {open ? wording.less : wording.more}
          <span className="sr-only">: {author.name}</span>
        </button>
      )}
      <div className="gr-by">
        {author.photo && (
          // Straight from Google, whose terms don't allow keeping a copy
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt=""
            height={40}
            loading="lazy"
            referrerPolicy="no-referrer"
            src={author.photo}
            width={40}
          />
        )}
        <div>
          {author.url ? <a href={author.url}>{author.name}</a> : <b>{author.name}</b>}
          <span>
            {review.when && `${review.when} · `}
            <a href={review.url}>
              {wording.view}
              <span className="sr-only">: {author.name}</span>
            </a>
          </span>
        </div>
      </div>
    </li>
  )
}

export const ReviewCards: React.FC<{
  /** Google's logo: its own file, unchanged (light text for a dark card, or dark for a light one) */
  logo: string
  /** For Google's panel when the cards can't load; null: only the link */
  panel: PanelKey | null
  placeId: string
  wording: CardWording
}> = ({ logo, panel, placeId, wording }) => {
  const box = useRef<HTMLDivElement>(null)
  const [found, setFound] = useState<PlaceReviews | 'failed' | null>(null)

  useEffect(() => {
    const holder = box.current
    if (!holder) return
    let gone = false
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        near.disconnect()
        void askForReviews().then((answer) => {
          if (!gone) setFound(answer ?? 'failed')
        })
      },
      { rootMargin: '200px' },
    )
    near.observe(holder)
    return () => {
      gone = true
      near.disconnect()
    }
  }, [])

  const link = (
    <a className="gr-all" href={reviewsLink(placeId)}>
      {wording.all}
    </a>
  )
  if (found === 'failed') {
    return panel ? (
      <GooglePanel {...panel} link={wording.all} placeId={placeId} />
    ) : (
      <div className="gr-panel">{link}</div>
    )
  }

  const cells = 1 + (found?.reviews.length ?? PLACES)
  const [before, after = ''] = wording.count.split('{count}')
  return (
    <div className="gr-wrap" ref={box}>
      <ul
        aria-busy={!found}
        className="gr-cards"
        // The rating's card takes up the cells the reviews leave empty, two or three across
        style={
          {
            '--gr-two': 1 + (cells % 2),
            '--gr-three': 1 + ((3 - (cells % 3)) % 3),
          } as React.CSSProperties
        }
      >
        <li className="gr-sum">
          <div>
            {found && (
              <>
                <b>{found.rating.toFixed(1)}</b>
                <Stars rating={found.rating} />
                <p>
                  {before}
                  {found.count.toLocaleString()}
                  {after}
                </p>
              </>
            )}
            {/* Google's own file, unchanged, at the height its terms give (16 to 19px) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="Google Maps" height={19} src={logo} />
          </div>
          {link}
        </li>
        {found
          ? found.reviews.map((review) => (
              <Card key={review.id} review={review} wording={wording} />
            ))
          : Array.from({ length: PLACES }, (_, i) => <li aria-hidden className="gr-wait" key={i} />)}
      </ul>
      <noscript>
        <style>{'.gr-wait{display:none!important}'}</style>
      </noscript>
      {wording.note && <p className="gr-note">{wording.note}</p>}
    </div>
  )
}
