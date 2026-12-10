import configPromise from '@payload-config'
import { createHmac, timingSafeEqual } from 'crypto'
import { getPayload } from 'payload'

import { site } from '@/site.config'

import { parseFrom } from '../email/adapter'
import { featureEnabled } from '../features'
import { REVEAL_SECRETS } from '../secrets'
import { DEFAULT_SEGMENT } from './segment'

// Resend's contacts, segments and broadcasts (the newsletters module; docs/architecture.md →
// Newsletters). The site's
// Subscribers are the list; Resend holds a copy in one segment and sends the newsletters. Nothing
// here ever tells Resend someone is subscribed again: a subscribed person goes without an
// "unsubscribed" value, so whoever unsubscribed in Resend (its link, Gmail's one-click) stays so.

const API = process.env.RESEND_API_URL || 'https://api.resend.com'
export { DEFAULT_SEGMENT } from './segment'

/** Email → Newsletter (only with the module, so read loosely). */
type NewsletterSettings = {
  apiKey?: string | null
  segmentName?: string | null
  webhookSecret?: string | null
  replyTo?: string | null
}

export type NewsletterConfig = {
  apiKey: string
  /** "Name <address>" from Email → Sending; null without a sender address */
  from: string | null
  replyTo: string | null
  segmentName: string
  /** Staging (EMAIL_OVERRIDE_TO set): its own segment, and broadcasts only to the test domain */
  stagingDomain: string | null
  webhookSecret: string | null
}

/** The newsletter settings with secrets in plain text, while Newsletters is switched on. */
export async function getNewsletterConfig(): Promise<NewsletterConfig | null> {
  if (!(await featureEnabled('newsletters'))) return null
  const payload = await getPayload({ config: configPromise })
  // No caller's req: reading with REVEAL_SECRETS through it would reveal secrets for the rest of
  // the request (LESSONS → Admin two-factor)
  const email = await payload.findGlobal({
    slug: 'email-settings',
    context: REVEAL_SECRETS,
    depth: 0,
    // The newsletter group only exists with the module
    select: {
      fromAddress: true,
      fromName: true,
      newsletter: true,
      provider: true,
      resendApiKey: true,
    } as never,
  })
  const n = (email as { newsletter?: NewsletterSettings | null }).newsletter
  const sending = email as {
    fromAddress?: string | null
    fromName?: string | null
    provider?: string | null
    resendApiKey?: string | null
  }
  const apiKey =
    n?.apiKey?.trim() ||
    (sending.provider !== 'smtp' ? sending.resendApiKey?.trim() : '') ||
    process.env.RESEND_API_KEY
  if (!apiKey) return null
  const envFrom = parseFrom(process.env.EMAIL_FROM)
  const address = sending.fromAddress || envFrom.address
  const override = process.env.EMAIL_OVERRIDE_TO?.trim()
  return {
    apiKey,
    from: address ? `${sending.fromName || envFrom.name || site.name} <${address}>` : null,
    replyTo: n?.replyTo || null,
    segmentName: `${n?.segmentName?.trim() || DEFAULT_SEGMENT}${override ? '-staging' : ''}`,
    stagingDomain: override ? (override.split('@')[1]?.toLowerCase() ?? override) : null,
    webhookSecret: n?.webhookSecret?.trim() || null,
  }
}

export class ResendError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** One call to Resend's API, waiting and trying again (five times) when it says to slow down. */
async function call<T>(
  config: NewsletterConfig,
  path: string,
  { body, method = 'GET' }: { body?: unknown; method?: string } = {},
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const form = body instanceof FormData
    const res = await fetch(`${API}${path}`, {
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        ...(body !== undefined && !form ? { 'Content-Type': 'application/json' } : {}),
      },
      method,
      signal: AbortSignal.timeout(20_000),
    })
    if (res.status === 429 && attempt < 5) {
      await wait((Number(res.headers.get('retry-after')) || 1) * 1000)
      continue
    }
    const data = (await res.json().catch(() => null)) as { message?: string } | null
    if (!res.ok) throw new ResendError(res.status, data?.message || res.statusText)
    return data as T
  }
}

/** Every item of a list Resend gives a page of 100 at a time, `after` the last one's id. */
async function* pages<T extends { id: string }>(config: NewsletterConfig, path: string) {
  const join = path.includes('?') ? '&' : '?'
  let after = ''
  for (;;) {
    const page = await call<{ data: T[]; has_more?: boolean }>(
      config,
      `${path}${join}limit=100${after ? `&after=${after}` : ''}`,
    )
    yield* page.data
    if (!page.has_more || !page.data.length) return
    after = page.data[page.data.length - 1].id
  }
}

const segmentIds = new Map<string, string>()

/** The segment's id, found by name (made if it isn't there), remembered while the server runs. */
export async function segmentId(config: NewsletterConfig): Promise<string> {
  const key = `${config.apiKey.slice(-6)}:${config.segmentName}`
  const known = segmentIds.get(key)
  if (known) return known
  for await (const segment of pages<{ id: string; name: string }>(config, '/segments')) {
    if (segment.name === config.segmentName) {
      segmentIds.set(key, segment.id)
      return segment.id
    }
  }
  const made = await call<{ id: string }>(config, '/segments', {
    body: { name: config.segmentName },
    method: 'POST',
  })
  segmentIds.set(key, made.id)
  return made.id
}

export type ContactUpdate = {
  email: string
  firstName?: string | null
  lastName?: string | null
  /** true unsubscribes; false subscribes again (only for a new sign-up); leave out otherwise */
  unsubscribed?: boolean
}

/**
 * CSV for Resend's contact import: quoted where needed, and nothing else. Not toCsv, whose guard
 * against spreadsheet formulas would put an apostrophe before an email starting with + or -.
 */
const plainCsv = (rows: string[][]) =>
  rows
    .map((row) =>
      row.map((cell) => (/[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(','),
    )
    .join('\r\n')

const contactPath = (email: string) => `/contacts/${encodeURIComponent(email)}`

/**
 * Whether this server may touch a contact. Contacts and their unsubscribed status belong to the
 * whole Resend account, which staging shares with live, so staging only ever touches addresses on
 * its test domain (EMAIL_OVERRIDE_TO's): never a real person, whatever its own list holds.
 */
export const mayTouch = (config: NewsletterConfig, email: string) =>
  !config.stagingDomain || email.toLowerCase().endsWith(`@${config.stagingDomain}`)

/**
 * A name as it goes to Resend: its tags put names into the email unescaped, so anything that
 * could be markup (or another tag) is taken out. No real name needs these characters.
 */
export const cleanName = (name: string | null | undefined) =>
  (name ?? '')
    .replace(/[<>{}"'`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)

/** Adds or updates one contact, in the segment. */
export async function saveContact(config: NewsletterConfig, contact: ContactUpdate) {
  if (!mayTouch(config, contact.email)) return
  const segment = await segmentId(config)
  const fields = {
    first_name: cleanName(contact.firstName),
    last_name: cleanName(contact.lastName),
    ...(contact.unsubscribed === undefined ? {} : { unsubscribed: contact.unsubscribed }),
  }
  try {
    await call(config, contactPath(contact.email), { body: fields, method: 'PATCH' })
  } catch (err) {
    if (!(err instanceof ResendError) || err.status !== 404) throw err
    await call(config, '/contacts', {
      body: { email: contact.email, ...fields, segments: [{ id: segment }] },
      method: 'POST',
    })
    return
  }
  await call(config, `${contactPath(contact.email)}/segments/${segment}`, { method: 'POST' })
}

/** Removes a contact from Resend altogether (they were deleted here). */
export async function deleteContact(config: NewsletterConfig, email: string) {
  if (!mayTouch(config, email)) return
  try {
    await call(config, contactPath(email), { method: 'DELETE' })
  } catch (err) {
    if (!(err instanceof ResendError) || err.status !== 404) throw err
  }
}

/**
 * Many contacts at once, as Resend's contact import (one upload, however many people), into the
 * segment. Subscribed people go in a file without an "unsubscribed" column, so nobody Resend has
 * as unsubscribed is changed; unsubscribed people go in a second file that says so.
 */
export async function importContacts(config: NewsletterConfig, all: ContactUpdate[]) {
  const contacts = all.filter((c) => mayTouch(config, c.email))
  if (!contacts.length) return []
  const segment = await segmentId(config)
  const groups = [
    contacts.filter((c) => !c.unsubscribed),
    contacts.filter((c) => c.unsubscribed),
  ] as const
  const ids: string[] = []
  for (const [i, group] of groups.entries()) {
    if (!group.length) continue
    const unsubscribed = i === 1
    const rows = group.map((c) => [
      c.email,
      cleanName(c.firstName),
      cleanName(c.lastName),
      ...(unsubscribed ? ['true'] : []),
    ])
    const header = ['Email', 'First Name', 'Last Name', ...(unsubscribed ? ['Unsubscribed'] : [])]
    const form = new FormData()
    form.set(
      'file',
      new Blob([`${plainCsv([header, ...rows])}\r\n`], { type: 'text/csv' }),
      'contacts.csv',
    )
    form.set(
      'column_map',
      JSON.stringify({
        email: 'Email',
        first_name: 'First Name',
        last_name: 'Last Name',
        ...(unsubscribed ? { unsubscribed: 'Unsubscribed' } : {}),
      }),
    )
    form.set('on_conflict', 'upsert')
    form.set('segments', JSON.stringify([{ id: segment }]))
    const made = await call<{ id: string }>(config, '/contacts/imports', {
      body: form,
      method: 'POST',
    })
    ids.push(made.id)
  }
  return ids
}

/** Everyone in the segment, a page of 100 at a time. */
export async function segmentContacts(config: NewsletterConfig) {
  const segment = await segmentId(config)
  const all: { email: string; unsubscribed: boolean }[] = []
  for await (const contact of pages<{ id: string; email: string; unsubscribed: boolean }>(
    config,
    `/segments/${segment}/contacts`,
  )) {
    all.push(contact)
  }
  return all
}

/** Makes a draft broadcast to the segment. Its id. */
export async function createBroadcast(
  config: NewsletterConfig,
  email: { html: string; name: string; subject: string },
) {
  if (!config.from) throw new ResendError(400, 'Add a sender address under Email → Sending first.')
  const made = await call<{ id: string }>(config, '/broadcasts', {
    body: {
      from: config.from,
      html: email.html,
      name: email.name,
      ...(config.replyTo ? { reply_to: config.replyTo } : {}),
      segment_id: await segmentId(config),
      // No text: Resend makes the plain text version from the HTML
      subject: email.subject,
    },
    method: 'POST',
  })
  return made.id
}

/** Sends a made broadcast now, or at `scheduledAt` (ISO). */
export const startBroadcast = (config: NewsletterConfig, id: string, scheduledAt?: string | null) =>
  call(config, `/broadcasts/${id}/send`, {
    body: scheduledAt ? { scheduled_at: scheduledAt } : {},
    method: 'POST',
  })

/** A broadcast's status in Resend: draft, scheduled, queued, sending or sent. */
export const broadcastStatus = async (config: NewsletterConfig, id: string) =>
  (await call<{ status: string }>(config, `/broadcasts/${id}`)).status

/** Removes a broadcast that hasn't gone (a draft, or a scheduled one, which cancels it). */
export const deleteBroadcast = (config: NewsletterConfig, id: string) =>
  call(config, `/broadcasts/${id}`, { method: 'DELETE' })

/**
 * Whether a webhook really came from Resend: its Svix signature (HMAC-SHA256 of id, timestamp
 * and the raw body, with the base64 secret after "whsec_"), sent within the last five minutes.
 */
export function verifyWebhook(
  secret: string,
  body: string,
  headers: { id: string | null; signature: string | null; timestamp: string | null },
  now = Date.now(),
) {
  const { id, signature, timestamp } = headers
  if (!id || !signature || !timestamp) return false
  if (Math.abs(now / 1000 - Number(timestamp)) > 5 * 60) return false
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64')
  const expected = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest()
  return signature.split(' ').some((part) => {
    const [version, value] = part.split(',')
    if (version !== 'v1' || !value) return false
    const given = Buffer.from(value, 'base64')
    return given.length === expected.length && timingSafeEqual(given, expected)
  })
}

export const STAT_TYPES = [
  'sent',
  'delivered',
  'bounced',
  'complained',
  'unsubscribed',
  'suppressed',
] as const
export type BroadcastStats = Record<(typeof STAT_TYPES)[number], number> & {
  sentAt: string | null
  status: string
}

/**
 * A broadcast's state and numbers: Resend's status and send time, and how many people each event
 * reached (counted from its recipient lists). Only what needs no tracking: opens and clicks would
 * need a tracking pixel and rewritten links, which need people's consent.
 */
export async function broadcastStats(
  config: NewsletterConfig,
  id: string,
): Promise<BroadcastStats> {
  const broadcast = await call<{ status: string; sent_at: string | null }>(
    config,
    `/broadcasts/${id}`,
  )
  // One list at a time: Resend allows a couple of requests a second, and call() waits when told
  const counts = {} as Record<(typeof STAT_TYPES)[number], number>
  for (const type of STAT_TYPES) {
    counts[type] = 0
    for await (const recipient of pages(config, `/broadcasts/${id}/recipients?type=${type}`)) {
      if (recipient) counts[type]++
    }
  }
  return {
    ...counts,
    sentAt: broadcast.sent_at,
    status: broadcast.status,
  }
}
