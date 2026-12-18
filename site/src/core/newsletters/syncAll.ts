import type { Endpoint } from 'payload'

import { isFullAdmin } from '../access'
import { getNewsletterConfig, importContacts } from './resend'

/**
 * POST /api/subscribers/resend-sync: the whole mailing list to Resend's segment as one contact
 * import, for the first time Newsletters is switched on or after a failed copy. Unsubscribed
 * people go as unsubscribed; nobody is subscribed again in Resend. Admins only.
 */
export const syncAllToResend: Endpoint = {
  path: '/resend-sync',
  method: 'post',
  handler: async (req) => {
    if (!isFullAdmin(req.user)) return Response.json({ message: 'Please log in.' }, { status: 401 })
    const config = await getNewsletterConfig()
    if (!config) {
      return Response.json(
        {
          message:
            'Switch on Newsletters (Site settings → Features) and add a full access Resend key under Email → Newsletter first.',
        },
        { status: 400 },
      )
    }
    const { docs } = await req.payload.find({
      collection: 'subscribers',
      depth: 0,
      overrideAccess: true,
      pagination: false,
      select: { email: true, firstName: true, lastName: true, unsubscribed: true },
    })
    try {
      await importContacts(
        config,
        docs.map((s) => ({
          email: s.email,
          firstName: s.firstName,
          lastName: s.lastName,
          unsubscribed: Boolean(s.unsubscribed),
        })),
      )
    } catch (err) {
      return Response.json(
        { message: `Resend refused it: ${(err as Error).message}` },
        { status: 502 },
      )
    }
    return Response.json({
      message: `${docs.length} ${docs.length === 1 ? 'person' : 'people'} sent to Resend’s "${config.segmentName}" segment, which takes a minute or two to update.`,
      ok: true,
    })
  },
}
