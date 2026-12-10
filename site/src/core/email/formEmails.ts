import type { BeforeEmail } from '@payloadcms/plugin-form-builder/types'
import type { PayloadRequest } from 'payload'

import type { Form, FormSubmission } from '@/payload-types'

import { fillContactTokens } from '../contacts'
import { getServerSideURL } from '../url'
import { EMAIL } from '../forms/fields'
import { resolveSentFrom, sentFromValue } from '../forms/routes'
import { getEmailDesign } from './design'
import { answersTable, emailButton, escapeHTML, renderEmail } from './template'

/**
 * Where a form email with "Email to" left empty goes until beforeEmail swaps in the addresses from
 * Email → Sending → "Send form notifications to" (or `NOTIFY_EMAIL`). The form builder only
 * takes a fixed fallback address, and that list can change in the admin.
 */
export const NOTIFY_PLACEHOLDER = 'notify@site-settings.invalid'

// The answers table exactly as the form builder draws {{*:table}}, so it can be swapped for ours
const pluginTable = (data: { field: string; value: string }[]) =>
  `<table>${Object.entries(Object.fromEntries(data.map(({ field, value }) => [field, value])))
    .map(([k, v]) => `<tr><td>${escapeHTML(k)}</td><td>${escapeHTML(v)}</td></tr>`)
    .join('')}</table>`

// The form builder HTML-escapes every {{answer}}. Right for the body, wrong for a subject or an
// address: o'brien@example.com arrives as o&#39;brien@example.com, which mail servers split at the
// ";" and send to brien@example.com, someone else
const unescaped = (value: string) =>
  value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')

// Only a plain address comes back from escaping. Anything else, such as a name in a template like
// {{name}} <{{email}}>, stays escaped, or a visitor could write real address syntax
const unescapedAddress = <T,>(value: T) => {
  if (typeof value !== 'string') return value
  return value
    .split(',')
    .map((part) => {
      const plain = unescaped(part.trim())
      return EMAIL.test(plain) ? plain : part.trim()
    })
    .join(', ')
}

/**
 * Every form email in the site's email design. The plain answers table becomes labelled rows
 * (the field labels, not their names) with a button to the submission in the admin; the
 * notification goes to the addresses under Email → Sending, or to the record's own address when it
 * was sent from a record's page (../forms/routes.ts); [phone], [email: Sales] and the like become
 * contact card details (Site settings → Company).
 */
export const brandFormEmails: BeforeEmail<FormSubmission> = async (emails, params) => {
  // Typed as beforeChange's arguments, but the form builder calls it from afterChange, with the
  // saved submission as `doc`
  const { doc, req } = params as unknown as { doc: FormSubmission; req: PayloadRequest }
  const { payload } = req
  const [design, settings, siteSettings, form] = await Promise.all([
    getEmailDesign(payload),
    payload.findGlobal({ slug: 'email-settings', depth: 0, select: { notifyEmails: true } }),
    payload.findGlobal({ slug: 'site-settings', depth: 0, select: { contacts: true } }),
    payload.findByID({
      collection: 'forms',
      depth: 0,
      id: typeof doc.form === 'object' ? doc.form.id : doc.form,
      req,
    }) as Promise<Form>,
  ])

  // Sent from a record's page that still takes the form: its own address, and a row naming it
  const formId = typeof doc.form === 'object' ? doc.form.id : doc.form
  const sent = doc.sentFrom?.collection
    ? await resolveSentFrom(
        payload,
        sentFromValue(doc.sentFrom.collection, doc.sentFrom.doc ?? 0),
        formId,
        req,
      )
    : null
  const own = sent ? sent.route.recipients(sent.doc).filter(Boolean) : []

  const answers = doc.submissionData ?? []
  const labels = new Map<string, string>(
    (form.fields ?? []).flatMap((f) => ('name' in f ? [[f.name, f.label || f.name] as const] : [])),
  )
  const plain = pluginTable([...answers, { field: 'formSubmissionID', value: String(doc.id) }])
  const branded =
    answersTable(design, [
      ...(sent ? [[sent.sentFrom.label, sent.sentFrom.title] as [string, string]] : []),
      ...answers.map(({ field, value }): [string, string] => [labels.get(field) ?? field, value]),
    ]) +
    // Not for an outside address (an artist's agent, say): they can't log in, and shouldn't see it
    (own.length
      ? ''
      : emailButton(
          design,
          `${getServerSideURL()}/admin/collections/form-submissions/${doc.id}`,
          'Open in the admin',
        ))

  const notify = own.length
    ? [...new Set(own)]
    : [
        ...new Set(
          (settings.notifyEmails ?? [])
            .map((r) => r.email)
            .concat(settings.notifyEmails?.length ? [] : [process.env.NOTIFY_EMAIL ?? ''])
            .filter(Boolean),
        ),
      ]

  return emails.flatMap((email) => {
    const to = String(email.to ?? '')
    if (to.includes(NOTIFY_PLACEHOLDER) && !notify.length) {
      payload.logger.warn(
        `Form notification not sent: add an address under Email → Sending → "Send form notifications to". Subject: ${email.subject}`,
      )
      return []
    }
    const html = fillContactTokens(
      String(email.html ?? '')
        // As functions: the answers are in `branded`, and a "$&" in one would be read as a pattern
        .replace(`<p>${plain}</p>`, () => branded)
        .replace(plain, () => branded)
        .replace(/^<div>([\s\S]*)<\/div>$/, '$1'),
      siteSettings,
    )
    const subject = fillContactTokens(unescaped(String(email.subject ?? '')), siteSettings)
    return [
      {
        ...email,
        bcc: unescapedAddress(email.bcc),
        cc: unescapedAddress(email.cc),
        from: unescapedAddress(email.from),
        html: renderEmail(design, { html, preheader: subject }),
        replyTo: unescapedAddress(email.replyTo),
        subject,
        to: to.includes(NOTIFY_PLACEHOLDER) ? notify.join(', ') : unescapedAddress(email.to),
      },
    ]
  })
}
