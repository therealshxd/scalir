import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { resendAdapter } from '@payloadcms/email-resend'
import { mkdir, writeFile } from 'fs/promises'
import path from 'path'
import type { EmailAdapter } from 'payload'

import type { EmailSetting } from '@/payload-types'
import { site } from '@/site.config'

import { REVEAL_SECRETS } from '../secrets'

const DEFAULT_FROM_NAME = site.name
// Resend's shared test sender: it only delivers to the Resend account's own address, which is
// enough to try a key before the site's domain is verified
const TEST_FROM_ADDRESS = 'onboarding@resend.dev'

/** `EMAIL_FROM` as "Name <address>" or a bare address. */
export function parseFrom(value: string | undefined) {
  const match = value?.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/)
  if (match) return { address: match[2].trim(), name: match[1].trim() || undefined }
  return { address: value?.trim() || undefined, name: undefined }
}

const envFrom = parseFrom(process.env.EMAIL_FROM)
const builtIn = {
  address: envFrom.address || TEST_FROM_ADDRESS,
  name: envFrom.name || DEFAULT_FROM_NAME,
}

// Recipients as text for the log, whatever shape they come in (address, { address }, or lists)
const recipients = (to: unknown): string =>
  Array.isArray(to)
    ? to.map(recipients).filter(Boolean).join(', ')
    : typeof to === 'string'
      ? to
      : to && typeof to === 'object' && 'address' in to
        ? String(to.address)
        : ''

type Delivery =
  | { kind: 'resend'; apiKey: string }
  | { kind: 'smtp'; host: string; port: number; user?: string; pass?: string }

/**
 * How email goes out, from the Email global's Sending tab: Resend with its API key, or SMTP through
 * Payload's Nodemailer adapter. Saved settings win; the environment (`RESEND_API_KEY`, or
 * `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`) fills in while they're empty. Null when
 * neither is set up.
 */
export function chooseDelivery(
  email: Pick<EmailSetting, 'provider' | 'resendApiKey' | 'smtp'> | null | undefined,
): Delivery | null {
  if (email?.provider === 'smtp') {
    const saved = email.smtp?.host?.trim()
    const host = saved || process.env.SMTP_HOST
    if (!host) return null
    const port = Number(saved ? email.smtp?.port : process.env.SMTP_PORT) || 587
    const user = (saved ? email.smtp?.user : process.env.SMTP_USER) || undefined
    const pass = (saved ? email.smtp?.password : process.env.SMTP_PASS) || undefined
    return { host, kind: 'smtp', pass, port, user }
  }
  const apiKey = email?.resendApiKey || process.env.RESEND_API_KEY
  return apiKey ? { apiKey, kind: 'resend' } : null
}

/**
 * Sends the site's email the way the Email global's Sending tab says, reading it each time, so a change
 * in the admin works straight away. `EMAIL_FROM` is a fallback for the sender, and
 * `EMAIL_OVERRIDE_TO` sends everything to one address (for testing on staging). With no delivery
 * set up the email is only logged (form answers and sign-ups are saved in the admin either way),
 * or, with `EMAIL_PREVIEW_DIR` set (local development), written there as an .html file to open in
 * a browser.
 */
export const siteEmailAdapter: EmailAdapter = ({ payload }) => ({
  name: 'site-email',
  defaultFromAddress: builtIn.address,
  defaultFromName: builtIn.name,
  sendEmail: async (message) => {
    const email = await payload.findGlobal({
      slug: 'email-settings',
      context: REVEAL_SECRETS,
      depth: 0,
      select: {
        fromAddress: true,
        fromName: true,
        provider: true,
        resendApiKey: true,
        smtp: true,
      },
    })
    const delivery = chooseDelivery(email)
    const fromName = email.fromName || envFrom.name || DEFAULT_FROM_NAME
    const fromAddress =
      email.fromAddress ||
      envFrom.address ||
      (delivery?.kind === 'smtp' && delivery.user?.includes('@')
        ? delivery.user
        : TEST_FROM_ADDRESS)

    if (!delivery) {
      const dir = process.env.EMAIL_PREVIEW_DIR
      if (dir) {
        const name = `${new Date().toISOString().replace(/[:.]/g, '-')}-${String(message.subject)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .slice(0, 50)}.html`
        await mkdir(dir, { recursive: true })
        await writeFile(
          path.join(dir, name),
          `<!-- To: ${recipients(message.to)} | Reply to: ${recipients(message.replyTo)} | Subject: ${message.subject} -->\n${message.html ?? ''}`,
        )
      }
      payload.logger.info(
        `Email not sent (no email delivery set up under Email → Sending). To: ${recipients(message.to)}, Subject: ${message.subject}`,
      )
      return { skipped: true }
    }

    // Payload's own emails (password resets) arrive with the built-in default sender; use the
    // one from Email → Sending instead
    const from =
      !message.from ||
      message.from === `"${builtIn.name}" <${builtIn.address}>` ||
      message.from === builtIn.address
        ? `${fromName} <${fromAddress}>`
        : message.from
    const overrideRecipientAddress = process.env.EMAIL_OVERRIDE_TO || undefined
    const defaults = { defaultFromAddress: fromAddress, defaultFromName: fromName }

    const adapter =
      delivery.kind === 'resend'
        ? resendAdapter({ ...defaults, apiKey: delivery.apiKey, overrideRecipientAddress })
        : await nodemailerAdapter({
            ...defaults,
            overrideRecipientAddress,
            // Checked by sending; verifying first would add a round trip to every email
            skipVerify: true,
            transportOptions: {
              auth: delivery.user ? { pass: delivery.pass, user: delivery.user } : undefined,
              host: delivery.host,
              port: delivery.port,
              secure: delivery.port === 465,
            },
          })
    return adapter({ payload }).sendEmail({ ...message, from })
  },
})
