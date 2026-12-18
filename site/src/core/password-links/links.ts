import crypto from 'crypto'
import type { CollectionSlug, Payload, PayloadRequest } from 'payload'

import { site } from '@/site.config'

import { chooseDelivery } from '../email/adapter'
import { getEmailDesign } from '../email/design'
import { emailButton, escapeHTML, renderEmail } from '../email/template'
import { REVEAL_SECRETS } from '../secrets'
import { getServerSideURL } from '../url'

// Links to set a password (B24): a new admin chooses their own, so nobody sends a password by email
// or text. The link is Payload's own "set a new password" page (/admin/reset/<token>), with the
// token saved on the account as Payload's "Forgot password?" saves it; setting the password ends
// it and logs them in (two-factor then holds the log-in if it's required). Server code only.

/** How long a link works: a new admin's invite, and a link sent to an admin who has a password */
export const INVITE_DAYS = 7
export const RESET_DAYS = 1

const DAY = 24 * 60 * 60_000

export const adminSlug = (payload: Payload) => payload.config.admin.user as CollectionSlug

/**
 * Whether an email to an admin reaches their own inbox: sending is set up (Email → Sending) and
 * not sent to one test address instead (`EMAIL_OVERRIDE_TO`, staging). Otherwise the link is shown
 * to copy. Read as sending reads it; not with the caller's req (its context would keep revealing
 * secrets for the rest of the request)
 */
export async function emailReachesAdmins(payload: Payload): Promise<boolean> {
  if (process.env.EMAIL_OVERRIDE_TO) return false
  const email = await payload.findGlobal({
    slug: 'email-settings',
    context: REVEAL_SECRETS,
    depth: 0,
    select: { provider: true, resendApiKey: true, smtp: true },
  })
  return Boolean(chooseDelivery(email)) || Boolean(process.env.EMAIL_PREVIEW_DIR)
}

/** A new link for this admin (any earlier one stops working), as its address */
export async function issuePasswordLink(
  payload: Payload,
  id: number | string,
  days: number,
  req?: Partial<PayloadRequest>,
): Promise<string> {
  const token = crypto.randomBytes(32).toString('hex')
  await payload.db.updateOne({
    collection: adminSlug(payload),
    data: {
      resetPasswordExpiration: new Date(Date.now() + days * DAY).toISOString(),
      resetPasswordToken: token,
    },
    id,
    req,
  })
  return `${getServerSideURL()}${payload.config.routes.admin}/reset/${token}`
}

/** The link, emailed in the site's design; whether it went (an email with no sending is skipped) */
export async function emailPasswordLink(
  payload: Payload,
  to: string,
  link: string,
  { days, invite }: { days: number; invite: boolean },
): Promise<boolean> {
  const name = site.name
  const lasts = days === 1 ? '1 day' : `${days} days`
  const subject = invite
    ? `Set your password for the ${name} website`
    : `Set a new password for the ${name} website`
  const heading = invite ? `You’ve been added to the ${name} website` : 'Set a new password'
  const text = invite
    ? `Choose your own password to finish setting up your login. The link works once, for ${lasts}.`
    : `Here is a link to set a new password for your login to the ${name} website. It works once, for ${lasts}. If you didn’t expect it, you can ignore this email: your password stays as it is.`
  try {
    const design = await getEmailDesign(payload)
    const result = (await payload.sendEmail({
      html: renderEmail(design, {
        html: `<h2>${escapeHTML(heading)}</h2><p>${escapeHTML(text)}</p>${emailButton(design, link, 'Set your password')}<p style="font-size:13px">Or copy this address into your browser: ${escapeHTML(link)}</p>`,
        preheader: text,
      }),
      subject,
      text: `${heading}\n\n${text}\n\n${link}`,
      to,
    })) as { skipped?: boolean } | undefined
    return !result?.skipped || Boolean(process.env.EMAIL_PREVIEW_DIR)
  } catch (err) {
    payload.logger.error({ err }, 'A password link could not be emailed')
    return false
  }
}
