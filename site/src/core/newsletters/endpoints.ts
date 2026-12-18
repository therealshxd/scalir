import type { CollectionSlug, Endpoint, PayloadRequest } from 'payload'

import { isFullAdmin } from '../access'
import { EMAIL } from '../forms/fields'
import { NEWSLETTER_SYSTEM } from './constants'
import { renderNewsletter } from './render'
import {
  broadcastStats,
  broadcastStatus,
  createBroadcast,
  deleteBroadcast,
  getNewsletterConfig,
  ResendError,
  segmentContacts,
  startBroadcast,
} from './resend'
import type { NewsletterDoc as Newsletter } from './types'

// The send panel's actions (./admin/SendPanel.tsx), for admins only:
// POST /api/newsletters/:id/test { to }        a test email of the latest draft, to any address
// POST /api/newsletters/:id/send { scheduledAt } the latest draft to the list, as a Resend broadcast
// POST /api/newsletters/:id/stats              Resend's numbers for a sent newsletter

// Only with the module: the slug isn't in the generated types without it
const NEWSLETTERS = 'newsletters' as CollectionSlug

const answer = (ok: boolean, message: string, status = ok ? 200 : 400) =>
  Response.json({ message, ok }, { status })

async function setup(
  req: PayloadRequest,
): Promise<{ refuse: Response } | { id: string; newsletter: Newsletter }> {
  if (!isFullAdmin(req.user)) return { refuse: answer(false, 'Please log in.', 401) }
  const id = String(req.routeParams?.id ?? '')
  const newsletter = (await req.payload
    .findByID({ collection: NEWSLETTERS, depth: 2, draft: true, id, overrideAccess: true })
    .catch(() => null)) as Newsletter | null
  if (!newsletter) return { refuse: answer(false, 'That newsletter wasn’t found.', 404) }
  return { id, newsletter }
}

const body = async (req: PayloadRequest) =>
  ((await req.json?.().catch(() => null)) ?? {}) as Record<string, unknown>

/** Saves sending details on a newsletter, past its lock. */
const record = (req: PayloadRequest, id: string, data: Record<string, unknown>) =>
  req.payload.update({
    collection: NEWSLETTERS,
    context: { [NEWSLETTER_SYSTEM]: true },
    data: data as never,
    id,
    overrideAccess: true,
  })

/** Newsletters being sent right now, so two presses can't both send one */
const sending = new Set<string>()

const hasContent = (n: Newsletter) => (n.sections ?? []).some((s) => s.include !== false)

export const sendTest: Endpoint = {
  path: '/:id/test',
  method: 'post',
  handler: async (req) => {
    const ready = await setup(req)
    if ('refuse' in ready) return ready.refuse
    const to = String((await body(req)).to ?? '')
      .trim()
      .toLowerCase()
    if (!EMAIL.test(to)) return answer(false, 'Enter the address to send the test to.')
    if (!hasContent(ready.newsletter)) return answer(false, 'Add a section first.')
    const firstName = (req.user as { name?: string } | null)?.name?.split(' ')[0]
    try {
      const result = (await req.payload.sendEmail({
        html: await renderNewsletter(req.payload, ready.newsletter, { firstName, kind: 'sample' }),
        subject: `[Test] ${ready.newsletter.subject}`,
        to,
      })) as { skipped?: boolean } | undefined
      if (result?.skipped) {
        return answer(
          false,
          'No email delivery is set up yet (Email → Sending), so nothing was sent.',
        )
      }
      return answer(
        true,
        `Test sent to ${to}. It uses a sample name, and its unsubscribe link goes to the site's page.`,
      )
    } catch (err) {
      req.payload.logger.error({ err, msg: 'Newsletter test failed' })
      return answer(false, `The email service refused it: ${(err as Error).message}`, 502)
    }
  },
}

export const sendNewsletter: Endpoint = {
  path: '/:id/send',
  method: 'post',
  handler: async (req) => {
    const ready = await setup(req)
    if ('refuse' in ready) return ready.refuse
    const { id, newsletter } = ready
    if (newsletter.sendStatus !== 'draft' || sending.has(id)) {
      return answer(false, 'This newsletter has already gone out.', 409)
    }
    // Claimed at once, before anything else is awaited: a second press finds it taken. One send
    // at a time per newsletter (the site runs as one server)
    sending.add(id)
    try {
      return await send(req, id, newsletter)
    } finally {
      sending.delete(id)
    }
  },
}

async function send(req: PayloadRequest, id: string, newsletter: Newsletter): Promise<Response> {
  // Read again now it's claimed: a send that finished while this request was starting has
  // already marked it
  const now = (await req.payload.findByID({
    collection: NEWSLETTERS,
    depth: 0,
    draft: true,
    id,
    overrideAccess: true,
    select: { sendStatus: true } as never,
  })) as Pick<Newsletter, 'sendStatus'>
  if (now.sendStatus !== 'draft') return answer(false, 'This newsletter has already gone out.', 409)
  if (!hasContent(newsletter)) return answer(false, 'Add a section first.')

  const when = (await body(req)).scheduledAt
  let scheduledAt: string | null = null
  if (when) {
    const date = new Date(String(when))
    if (Number.isNaN(date.getTime()) || date.getTime() < Date.now() + 60_000) {
      return answer(false, 'Choose a time at least a minute from now.')
    }
    if (date.getTime() > Date.now() + 30 * 24 * 60 * 60_000) {
      return answer(false, 'Choose a time within the next 30 days.')
    }
    scheduledAt = date.toISOString()
  }

  const config = await getNewsletterConfig()
  if (!config) {
    return answer(
      false,
      'Newsletters aren’t set up: switch them on in Site settings → Features and add a full access Resend key under Email → Newsletter.',
    )
  }
  if (!config.from) return answer(false, 'Add a sender address under Email → Sending first.')

  try {
    // Staging shares Resend with live, and broadcasts ignore EMAIL_OVERRIDE_TO: only send when
    // everyone in staging's segment is on the test address's domain
    if (config.stagingDomain) {
      const outside = (await segmentContacts(config)).filter(
        (c) => !c.email.toLowerCase().endsWith(`@${config.stagingDomain}`),
      )
      if (outside.length) {
        return answer(
          false,
          `Not sent: this is a staging site and ${outside.length === 1 ? '1 person' : `${outside.length} people`} in "${config.segmentName}" ${outside.length === 1 ? 'isn’t' : 'aren’t'} on @${config.stagingDomain}. Staging only sends to test addresses.`,
        )
      }
    }

    // Drawn before anything changes: a section that fails to draw leaves the draft as it was
    const html = await renderNewsletter(req.payload, newsletter, { kind: 'broadcast' })
    // Published as it goes out, and locked from then on
    const asSaved = (await req.payload.findByID({
      collection: NEWSLETTERS,
      depth: 0,
      draft: true,
      id,
      overrideAccess: true,
    })) as unknown as Newsletter
    await record(req, id, {
      _status: 'published',
      preheader: asSaved.preheader,
      sections: asSaved.sections,
      sendStatus: 'sending',
      subject: asSaved.subject,
      title: asSaved.title,
    })
    let broadcastId: string
    try {
      broadcastId = await createBroadcast(config, {
        html,
        name: newsletter.title,
        subject: newsletter.subject,
      })
      await record(req, id, { broadcastId })
    } catch (err) {
      // Nothing went to anyone: back to a draft that can be sent again. A broadcast made before
      // saving its id failed is a draft in Resend that never goes out
      await record(req, id, { broadcastId: null, sendStatus: 'draft' })
      throw err
    }
    try {
      await startBroadcast(config, broadcastId, scheduledAt)
    } catch (err) {
      // A time-out can hide a send Resend did take: ask before calling it unsent, so pressing
      // Send again can't send it twice
      const status = await broadcastStatus(config, broadcastId).catch(() => 'unknown')
      if (status === 'draft') {
        await deleteBroadcast(config, broadcastId).catch(() => null)
        await record(req, id, { broadcastId: null, sendStatus: 'draft' })
        throw err
      }
      if (status === 'unknown') {
        await record(req, id, { sendStatus: 'sending' })
        return answer(
          false,
          'Resend didn’t answer, so it may or may not be going out. Check Broadcasts in Resend (or "Refresh numbers" in a minute) before doing anything else.',
          502,
        )
      }
    }
    await record(req, id, {
      scheduledFor: scheduledAt,
      sendStatus: scheduledAt ? 'scheduled' : 'sent',
      sentAt: scheduledAt ? null : new Date().toISOString(),
    })
    return answer(
      true,
      scheduledAt
        ? 'Scheduled. Resend sends it at that time; refresh the numbers afterwards.'
        : 'Sent to Resend, which is sending it to everyone subscribed now.',
    )
  } catch (err) {
    req.payload.logger.error({ err, msg: 'Newsletter send failed' })
    const reason = err instanceof ResendError ? err.message : 'Something went wrong.'
    return answer(false, `Not sent: ${reason}`, 502)
  }
}

export const refreshStats: Endpoint = {
  path: '/:id/stats',
  method: 'post',
  handler: async (req) => {
    const ready = await setup(req)
    if ('refuse' in ready) return ready.refuse
    const { id, newsletter } = ready
    if (!newsletter.broadcastId) return answer(false, 'This newsletter hasn’t been sent.')
    const config = await getNewsletterConfig()
    if (!config) return answer(false, 'Newsletters aren’t set up (Site settings → Features).')
    try {
      const stats = await broadcastStats(config, newsletter.broadcastId)
      // A send Resend never took (it didn't answer at the time): back to a draft to send again
      if (stats.status === 'draft' && newsletter.sendStatus === 'sending') {
        await deleteBroadcast(config, newsletter.broadcastId).catch(() => null)
        await record(req, id, { broadcastId: null, sendStatus: 'draft' })
        return answer(
          true,
          'Resend has it as a draft, so it didn’t go out. It’s back to a draft here: send it again when ready.',
        )
      }
      const sent = stats.status === 'sent'
      await record(req, id, {
        ...(sent ? { sendStatus: 'sent', sentAt: stats.sentAt ?? newsletter.sentAt } : {}),
        stats: {
          bounced: stats.bounced,
          complained: stats.complained,
          delivered: stats.delivered,
          sent: stats.sent,
          suppressed: stats.suppressed,
          unsubscribed: stats.unsubscribed,
          updatedAt: new Date().toISOString(),
        },
      })
      return answer(true, 'Numbers updated.')
    } catch (err) {
      req.payload.logger.error({ err, msg: 'Newsletter numbers failed' })
      return answer(
        false,
        `Resend didn’t answer: ${err instanceof ResendError ? err.message : 'try again'}`,
        502,
      )
    }
  },
}
