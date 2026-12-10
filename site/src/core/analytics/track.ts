// Sends one event to every analytics tool that is loaded (./Analytics.tsx). Safe to call anywhere
// in the browser: tools that aren't loaded, or weren't consented to, are skipped. The events, and
// what Meta and TikTok call each, are listed in src/site.config.ts → analytics.events.

import { site } from '@/site.config'

import type { AnalyticsEvent } from '../site'

export type TrackEvent = keyof typeof site.analytics.events & string

type Gtag = (...args: unknown[]) => void

declare global {
  interface Window {
    umami?: { track: (event: string, data?: Record<string, unknown>) => void }
    gtag?: Gtag
    fbq?: (...args: unknown[]) => void
    ttq?: { track: (event: string, data?: Record<string, unknown>) => void; page: () => void }
    /** Google Ads conversion labels, set by the Analytics component */
    __siteAds?: { conversionId: string; conversions: Record<string, string> }
  }
}

// Each tool on its own: one that fails, or isn't fully loaded yet, never stops the others
const safely = (send: () => void) => {
  try {
    send()
  } catch {
    // Analytics must never break the page
  }
}

/** The attribute a page sets for the details every event sent from it carries */
export const TRACK_CONTEXT = 'data-track-context'

/**
 * The page's own details for every event, from any element with the attribute (JSON):
 * `<div data-track-context={JSON.stringify({ campaign: 'spring-offer' })}>`. Only strings count.
 */
const pageDetails = (): Record<string, string> => {
  const details: Record<string, string> = {}
  for (const el of document.querySelectorAll(`[${TRACK_CONTEXT}]`)) {
    try {
      const parsed: unknown = JSON.parse(el.getAttribute(TRACK_CONTEXT) ?? '')
      if (!parsed || typeof parsed !== 'object') continue
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === 'string' && value) details[key] = value
      }
    } catch {
      // A broken attribute adds nothing
    }
  }
  return details
}

export function track(event: TrackEvent, eventData: Record<string, string> = {}) {
  if (typeof window === 'undefined') return
  // The event's own details win over the page's
  const data = { ...pageDetails(), ...eventData }
  safely(() => {
    if (typeof window.umami?.track === 'function') window.umami.track(event, data)
  })
  safely(() => window.gtag?.('event', event, data))
  safely(() => {
    const ads = window.__siteAds
    const label = ads?.conversions[event]
    if (ads && label)
      window.gtag?.('event', 'conversion', { send_to: `${ads.conversionId}/${label}` })
  })
  // Meta and TikTok only count the standard events they optimise ads for
  const { meta, tiktok } = (site.analytics.events as Record<string, AnalyticsEvent>)[event] ?? {}
  if (meta) safely(() => window.fbq?.('track', meta, data))
  if (tiktok) safely(() => window.ttq?.track(tiktok, data))
}

// A plain string: not every site lists it, so it isn't always one of the site's TrackEvents
const PHONE_EVENT: string = 'phone_click'

/**
 * Counts a tap on a phone number. Any `tel:` link counts, wherever it is, so nothing has to be
 * marked up and numbers added later are counted too. Only on a site that lists the event in
 * src/site.config.ts → analytics.events.
 */
export function trackPhoneTap(target: Element | null) {
  if (!(PHONE_EVENT in site.analytics.events)) return
  if (target?.closest('a[href^="tel:"]')) track(PHONE_EVENT as TrackEvent)
}
