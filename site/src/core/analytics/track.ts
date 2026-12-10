// Sends one event to every analytics tool that is loaded (./Analytics.tsx). Safe to call anywhere
// in the browser: tools that aren't loaded, or weren't consented to, are skipped. The events, and
// what Meta and TikTok call each, are listed in src/site.config.ts → analytics.events.

import { site } from '@/site.config'

import { toDialNumber } from '../settings/fields'
import type { AnalyticsEvent } from '../site'

export type TrackEvent = keyof typeof site.analytics.events & string

type Gtag = (...args: unknown[]) => void

declare global {
  interface Window {
    umami?: { track: (event: string, data?: Record<string, unknown>) => void }
    gtag?: Gtag
    dataLayer?: unknown[]
    /** Set by the Analytics component once Tag Manager is loaded */
    __siteGtm?: boolean
    fbq?: (...args: unknown[]) => void
    ttq?: {
      track: (event: string, data?: Record<string, unknown>) => void
      page: () => void
      identify?: (ids: Record<string, string>) => void
    }
    /** Set by the Analytics component: TikTok may be sent a sender's hashed email and phone */
    __siteTikTokMatch?: boolean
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

/** The page's name for Meta and TikTok: its main heading, or else its title */
const pageName = () =>
  document.querySelector('main h1')?.textContent?.trim() || document.title.trim()

/**
 * TikTok's shape for an event's details: what it was about (the form, the button, the page) and
 * where. Nothing about value or price: a site has none to give
 */
const tiktokData = (data: Record<string, string>) => ({
  contents: [
    {
      content_id: location.pathname,
      content_name: data.form || data.label || data.source || pageName(),
      content_type: 'product',
    },
  ],
})

/** The email address and phone number a visitor sent in a form */
export type Contact = { email?: string; phone?: string }

const isDialNumber = (value: string) => /^\+\d{7,15}$/.test(toDialNumber(value))

/** The first email and phone fields with a usable value in a sent form */
export function contactFrom(data: FormData): Contact {
  const contact: Contact = {}
  for (const [name, value] of data.entries()) {
    if (typeof value !== 'string' || !value.trim()) continue
    if (!contact.email && /e-?mail/i.test(name) && value.includes('@')) contact.email = value
    else if (!contact.phone && /phone|mobile|^tel/i.test(name) && isDialNumber(value)) {
      contact.phone = value
    }
  }
  return contact
}

const sha256 = async (value: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')

/**
 * TikTok's advanced matching: the email (trimmed, lower case) and the phone (international
 * format) hashed in the browser, as TikTok asks. Nothing readable leaves the page
 */
export async function hashedContact(contact: Contact): Promise<Record<string, string> | null> {
  const ids: Record<string, string> = {}
  const email = contact.email?.trim().toLowerCase()
  const phone = contact.phone ? toDialNumber(contact.phone) : ''
  if (email) ids.email = await sha256(email)
  if (isDialNumber(phone)) ids.phone_number = await sha256(phone)
  return Object.keys(ids).length ? ids : null
}

/**
 * `contact`: the email and phone a visitor just sent (`contactFrom(formData)`). TikTok gets them
 * hashed before the event, only when the site switched matching on and the visitor accepted
 * marketing cookies (Site settings → Analytics → TikTok Pixel); no other tool ever sees them
 */
export function track(event: TrackEvent, eventData: Record<string, string> = {}, contact?: Contact) {
  if (typeof window === 'undefined') return
  // The event's own details win over the page's
  const data = { ...pageDetails(), ...eventData }
  safely(() => {
    if (typeof window.umami?.track === 'function') window.umami.track(event, data)
  })
  safely(() => window.gtag?.('event', event, data))
  // Tag Manager's triggers listen for dataLayer events; never the contact details
  if (window.__siteGtm) safely(() => window.dataLayer?.push({ event, ...data }))
  safely(() => {
    const ads = window.__siteAds
    const label = ads?.conversions[event]
    if (ads && label)
      window.gtag?.('event', 'conversion', { send_to: `${ads.conversionId}/${label}` })
  })
  // Meta and TikTok only count the standard events they optimise ads for
  const { meta, tiktok } = (site.analytics.events as Record<string, AnalyticsEvent>)[event] ?? {}
  if (meta) safely(() => window.fbq?.('track', meta, data))
  if (tiktok) {
    const send = () => safely(() => window.ttq?.track(tiktok, tiktokData(data)))
    if (!contact || !window.__siteTikTokMatch || !window.ttq?.identify) return send()
    // identify goes first, so TikTok ties the event to the person
    hashedContact(contact)
      .then((ids) => ids && safely(() => window.ttq?.identify?.(ids)))
      .catch(() => {})
      .finally(send)
  }
}

/**
 * Counts a visit to a page listed in src/site.config.ts → analytics.viewContent as Meta's and
 * TikTok's ViewContent. Only those two: Google Analytics and Umami count every page already
 */
export function trackView() {
  const pages = site.analytics.viewContent
  if (!pages?.some((start) => location.pathname.startsWith(start))) return
  const name = pageName()
  safely(() => window.fbq?.('track', 'ViewContent', { content_name: name }))
  safely(() => window.ttq?.track('ViewContent', tiktokData({ label: name })))
}

// Like the phone event: only on a site that lists it
const CTA_EVENT: string = 'cta_click'

/**
 * Counts a click on a call or contact link (src/site.config.ts → analytics.ctaLinks) as
 * `cta_click`, named by the link's words. Any matching link counts, so buttons added in the
 * admin are counted too
 */
export function trackCtaClick(target: Element | null) {
  const links = site.analytics.ctaLinks
  if (!links?.length || !(CTA_EVENT in site.analytics.events)) return
  const link = target?.closest<HTMLAnchorElement>('a[href]')
  if (!link) return
  const url = new URL(link.href, location.href)
  if (url.origin !== location.origin) return
  const hit = links.some((l) => (l.startsWith('#') ? url.hash === l : url.pathname === l))
  if (hit) track(CTA_EVENT as TrackEvent, { label: link.textContent?.trim() || url.pathname })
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
