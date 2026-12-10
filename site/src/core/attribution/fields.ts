import type { Field } from 'payload'

// Where a visitor came from: the campaign tags (UTMs) and ad click IDs of the link they arrived
// by, saved with what they send (form submissions, sign-ups, a site's own quotes and bookings) so
// a lead can be traced to its campaign. Read in the browser (./client.ts) and checked again here
// on the server: it comes from the address bar, so nothing in it is trusted.

export const ATTRIBUTION_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'fbclid',
  'ttclid',
] as const

export type AttributionParam = (typeof ATTRIBUTION_PARAMS)[number]

/** The tags found, and the page the visitor arrived on (a path on this site) */
export type Attribution = Partial<Record<AttributionParam | 'landingPage', string>>

/** The hidden field forms carry it in (./AttributionField.tsx) */
export const ATTRIBUTION_FIELD = '_attribution'

const MAX_LENGTH = 200

const CONTROL = /[\u0000-\u001f\u007f]/g

const text = (value: unknown) =>
  typeof value === 'string' ? value.replace(CONTROL, '').trim().slice(0, MAX_LENGTH) : ''

/**
 * The known tags from a JSON string or an object, each trimmed to 200 characters, plus the landing
 * page when it is a path on this site. Null when there is no tag: a landing page alone says nothing
 * about a campaign.
 */
export function cleanAttribution(raw: unknown): Attribution | null {
  let data = raw
  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw.slice(0, 4000))
    } catch {
      return null
    }
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  const input = data as Record<string, unknown>
  const found: Attribution = {}
  for (const param of ATTRIBUTION_PARAMS) {
    const value = text(input[param])
    if (value) found[param] = value
  }
  if (!Object.keys(found).length) return null
  const landingPage = text(input.landingPage)
  // A path on this site, never another address (`//host` or `/\host` would be one)
  if (/^\/(?![/\\])/.test(landingPage)) found.landingPage = landingPage
  return found
}

/** What a form sent in its hidden attribution field, checked. For a site's own server actions. */
export const attributionFrom = (formData: FormData) =>
  cleanAttribution(formData.get(ATTRIBUTION_FIELD))

/**
 * The whole Attribution group to save, every tag set or cleared, so an update never leaves tags
 * from an older visit beside new ones.
 */
export const attributionData = (attribution: Attribution | null) =>
  Object.fromEntries(
    [...ATTRIBUTION_PARAMS, 'landingPage' as const].map((key) => [key, attribution?.[key] ?? null]),
  )

const labels: Record<AttributionParam | 'landingPage', string> = {
  utm_source: 'Source',
  utm_medium: 'Medium',
  utm_campaign: 'Campaign',
  utm_term: 'Term',
  utm_content: 'Content',
  gclid: 'Google Ads click ID',
  fbclid: 'Meta click ID',
  ttclid: 'TikTok click ID',
  landingPage: 'Landing page',
}

/**
 * On Form submissions and Subscribers (and a site's own collections of leads): the campaign tags
 * the person arrived with, read only, shown only when there are some.
 */
export const attributionField: Field = {
  name: 'attribution',
  type: 'group',
  admin: {
    condition: (data) =>
      Object.values((data?.attribution ?? {}) as Record<string, unknown>).some(Boolean),
    description:
      'The campaign tags (UTMs) and ad click IDs of the link they arrived by. Kept for the visit only when they accepted cookies; otherwise only from the page they sent this on.',
    position: 'sidebar',
    readOnly: true,
  },
  fields: [...ATTRIBUTION_PARAMS, 'landingPage' as const].map((name) => ({
    name,
    type: 'text' as const,
    label: labels[name],
  })),
  label: 'Attribution',
}
