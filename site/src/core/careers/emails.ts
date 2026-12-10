import type { Payload } from 'payload'

import { site } from '@/site.config'

import { getEmailDesign } from '../email/design'
import { answersTable, emailButton, escapeHTML, renderEmail, textToHtml } from '../email/template'
import { getServerSideURL } from '../url'
import type { ApplicationDoc, CareersSettings } from './types'

/**
 * The notification to the business (Site settings → Careers → "Send new applications to", or
 * else Email → Sending → "Send form notifications to") and the confirmation to the applicant,
 * both in the email design (Email → Design). Personal details stay in the admin: the
 * notification has the essentials and a link, not the CV. Failures are logged, never thrown, so
 * an email problem can't lose an application.
 */
export const sendApplicationEmails = async ({
  payload,
  application,
  roleTitle,
  hasCV,
}: {
  payload: Payload
  application: ApplicationDoc
  roleTitle: string
  hasCV: boolean
}) => {
  const [settings, emailSettings, design] = await Promise.all([
    payload.findGlobal({ slug: 'site-settings', depth: 0 }),
    payload.findGlobal({ slug: 'email-settings', depth: 0, select: { notifyEmails: true } }),
    getEmailDesign(payload),
  ])
  const company = settings.companyName || site.name
  const careers = (settings as unknown as { careers?: CareersSettings }).careers
  const careersTo = (careers?.notifyEmails || []).map((r) => r.email)
  const formsTo = (emailSettings.notifyEmails || []).map((r) => r.email)
  const to = [
    ...new Set(
      (careersTo.length
        ? careersTo
        : formsTo.length
          ? formsTo
          : [process.env.NOTIFY_EMAIL || '']
      ).filter(Boolean),
    ),
  ]
  const adminLink = `${getServerSideURL()}/admin/collections/applications/${application.id}`

  if (to.length) {
    const rows: [string, string][] = [
      ['Role', roleTitle],
      ['Name', application.name],
      ['Email', application.email],
      ['Phone', application.phone],
      ...(site.careers?.qualification
        ? ([
            [site.careers.qualification.numberLabel, application.registrationNumber || 'Not given'],
          ] as [string, string][])
        : []),
      ['Right to work in the UK', application.rightToWork ? 'Confirmed' : 'Not confirmed'],
      ['CV', hasCV ? 'Attached in the admin' : 'None sent'],
    ]
    await payload
      .sendEmail({
        to,
        replyTo: application.email,
        subject: `New application: ${roleTitle} – ${application.name}`,
        text: [
          `New application from the ${company} website.`,
          '',
          ...rows.map(([k, v]) => `${k}: ${v}`),
          '',
          'About them:',
          application.message || '',
          '',
          `Open it in the admin: ${adminLink}`,
        ].join('\n'),
        html: renderEmail(design, {
          html: [
            `<p>New application from the ${escapeHTML(company)} website.</p>`,
            answersTable(design, [...rows, ['About them', application.message || '']]),
            emailButton(design, adminLink, 'Open in the admin'),
          ].join(''),
          preheader: `${roleTitle}: ${application.name}`,
        }),
      })
      .catch((err: unknown) =>
        payload.logger.error({
          err,
          msg: `Application ${application.id}: notification email failed`,
        }),
      )
  } else {
    payload.logger.warn(
      `Application ${application.id}: no address in Site settings → Careers or Email → Sending, so no notification was sent`,
    )
  }

  const confirmation = careers?.confirmation
  if (confirmation?.subject && confirmation.message) {
    const firstName = application.name.split(/\s+/)[0] || application.name
    // "the Site manager role", or "a role with us" for a general application
    const role = application.job ? `the ${roleTitle} role` : 'a role with us'
    const fill = (s: string) => s.replaceAll('{name}', firstName).replaceAll('{role}', role)
    const body = fill(confirmation.message)
    await payload
      .sendEmail({
        to: application.email,
        subject: fill(confirmation.subject),
        text: body,
        html: renderEmail(design, {
          html: textToHtml(body),
          preheader: fill(confirmation.subject),
        }),
      })
      .catch((err: unknown) =>
        payload.logger.error({
          err,
          msg: `Application ${application.id}: confirmation email failed`,
        }),
      )
  }
}
