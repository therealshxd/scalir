import type { Endpoint, PayloadRequest } from 'payload'

import { isAdmin, isFullAdmin } from '../access'
import {
  adminSlug,
  emailPasswordLink,
  emailReachesAdmins,
  INVITE_DAYS,
  issuePasswordLink,
  RESET_DAYS,
} from './links'

// /api/<admins>/password-link/…: the admin screens' requests (./PasswordChoice.tsx,
// ./PasswordLinkPanel.tsx). Only a full admin sends a link for an account, as only a full admin
// changes other admins' security.

const json = (body: unknown, status = 200) => Response.json(body, { status })

/** GET /password-link/status: whether a link would reach the admin's own inbox */
const status: Endpoint = {
  path: '/password-link/status',
  method: 'get',
  handler: async (req: PayloadRequest) => {
    if (!isAdmin(req.user)) return json({ error: 'Log in first.' }, 401)
    return json({ emailWorks: await emailReachesAdmins(req.payload) })
  },
}

/**
 * POST /:id/password-link: a new link for that account, emailed when that reaches them, and also
 * shown when it doesn't (no sending set up, or staging's one test inbox). A new link stops the old
 * one. An invited admin who hasn't set a password yet gets 7 days, anyone else 1
 */
const send: Endpoint = {
  path: '/:id/password-link',
  method: 'post',
  handler: async (req: PayloadRequest) => {
    if (!isFullAdmin(req.user))
      return json({ error: 'Only a full admin can send a link to set a password.' }, 403)
    const id = req.routeParams?.id as string | undefined
    const { payload } = req
    const account = id
      ? ((await payload
          .findByID({ collection: adminSlug(payload), depth: 0, disableErrors: true, id, overrideAccess: true })
          .catch(() => null)) as { email?: string | null; id: number | string; invitedAt?: string | null } | null)
      : null
    if (!account?.email) return json({ error: 'That account doesn’t exist.' }, 404)
    const invite = Boolean(account.invitedAt)
    const days = invite ? INVITE_DAYS : RESET_DAYS
    const link = await issuePasswordLink(payload, account.id, days)
    // Who sent a link to whom (never the link itself)
    payload.logger.info(`Admin ${req.user.id} made a link to set a password for admin ${account.id}`)
    const reaches = await emailReachesAdmins(payload)
    // Sent even when it won't reach them (staging's test inbox), so the email itself can be checked
    const sent = await emailPasswordLink(payload, account.email, link, { days, invite })
    return json({
      days,
      sent: reaches && sent,
      to: account.email,
      ...(reaches && sent ? {} : { link }),
    })
  },
}

export const passwordLinkEndpoints: Endpoint[] = [status, send]
