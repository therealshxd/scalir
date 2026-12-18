'use client'

import React, { useEffect, useRef, useState } from 'react'

// Google's ready-made review panel (Places UI Kit, in the Maps JavaScript API): the rating and up to
// five reviews Google picks, drawn by Google with its own credits. Google counts each panel shown
// (10,000 a month are free, December 2026), so it loads only as it comes near the screen. Without it
// (no JavaScript, Google unreachable, the key refused) the link under it still leads to the reviews.
// The reviews module's "Google's panel", and the cards' fallback (./ReviewCards.tsx).

type MapsWindow = Window & {
  google?: { maps?: { importLibrary?: (name: string) => Promise<unknown> } }
  googlePanelReady?: () => void
}

const PATIENCE = 15_000

/** Every review of the place on Google */
export const reviewsLink = (placeId: string) =>
  `https://search.google.com/local/reviews?placeid=${encodeURIComponent(placeId)}`

/** Google's script, once per visit whatever the number of panels and pages */
let script: Promise<void> | null = null

const loadGoogle = (key: string, language: string, region: string) => {
  script ??= new Promise<void>((resolve, reject) => {
    const page = window as MapsWindow
    const tag = document.createElement('script')
    const give = () => {
      script = null
      tag.remove()
      reject(new Error('Google Maps did not load'))
    }
    const timer = setTimeout(give, PATIENCE)
    page.googlePanelReady = () => {
      clearTimeout(timer)
      resolve()
    }
    const url = new URL('https://maps.googleapis.com/maps/api/js')
    url.search = new URLSearchParams({
      callback: 'googlePanelReady',
      key,
      language,
      libraries: 'places',
      loading: 'async',
      region,
      v: 'weekly',
    }).toString()
    tag.async = true
    tag.src = url.toString()
    tag.onerror = () => {
      clearTimeout(timer)
      give()
    }
    document.head.append(tag)
  })
  return script
}

const element = (name: string, ...children: HTMLElement[]) => {
  const made = document.createElement(name)
  made.append(...children)
  return made
}

export type PanelKey = {
  /** The public maps key: allowed the Maps JavaScript API and the Places API (New) */
  apiKey: string
  /** Google's language and region codes, from the site's locale (en-GB: en, GB) */
  language: string
  region: string
}

export const GooglePanel: React.FC<PanelKey & { link: string; placeId: string }> = ({
  apiKey,
  language,
  link,
  placeId,
  region,
}) => {
  const box = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const holder = box.current
    if (!holder) return
    let gone = false
    const fail = () => {
      if (!gone) setFailed(true)
    }
    const show = async () => {
      try {
        await loadGoogle(apiKey, language, region)
        await (window as MapsWindow).google?.maps?.importLibrary?.('places')
        if (gone) return
        const request = element('gmp-place-details-place-request')
        request.setAttribute('place', placeId)
        const panel = element(
          'gmp-place-details',
          request,
          element('gmp-place-name'),
          element('gmp-place-rating'),
          element('gmp-place-reviews'),
        )
        panel.addEventListener('gmp-error', fail)
        holder.replaceChildren(panel)
      } catch {
        fail()
      }
    }
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        near.disconnect()
        void show()
      },
      { rootMargin: '200px' },
    )
    near.observe(holder)
    return () => {
      gone = true
      near.disconnect()
      holder.replaceChildren()
    }
  }, [apiKey, language, placeId, region])

  return (
    <div className="gr-panel">
      {!failed && <div className="gr-panel-box" ref={box} />}
      <noscript>
        <style>{'.gr-panel-box{display:none}'}</style>
      </noscript>
      <a className="gr-all" href={reviewsLink(placeId)}>
        {link}
      </a>
    </div>
  )
}
