'use server'

import configPromise from '@payload-config'
import { redirect } from 'next/navigation'
import { type CollectionSlug, getPayload } from 'payload'

import type { SiteSetting, Subscriber } from '@/payload-types'
import { site } from '@/site.config'

import { attributionData, attributionFrom } from '../attribution/fields'
import { getEmailDesign } from '../email/design'
import { footerLink, renderEmail, textToHtml } from '../email/template'
import { EMAIL } from '../forms/fields'
import { allowRequest, checkSpam, HONEYPOT } from '../spam/spam'
import { isValidUnsubscribe, unsubscribeUrl } from './unsubscribe'

export type SignUpField = 'name' | 'email' | 'consent'

export type SignUpState = {
  status: 'idle' | 'invalid' | 'success' | 'already' | 'error'
  errors?: Partial<Record<SignUpField, string>>
  /** A message for the whole form (spam check, too many tries); otherwise the error message */
  message?: string
  // Echoed back so the form can refill itself; React resets it after every submit.
  values?: { name: string; email: string; consent: boolean }
}

/**
 * Where the sign-up came from (one of site.mailingList.sources) and, where the site allows it,
 * the item it is for (site.mailingList.attach, e.g. the event of a "Notify me"). Both come from
 * the browser, so both are checked.
 */
export type SignUpTarget = { source: string; attachTo?: number }

const limits = { name: 100, email: 255 }
const attach = site.mailingList.attach

/**
 * Adds someone to the mailing list after the honeypot, rate limit and Turnstile or reCAPTCHA
 * checks, and sends a new sign-up the welcome email with its unsubscribe link.
 */
export async function subscribe(
  { source, attachTo }: SignUpTarget,
  _previous: SignUpState,
  formData: FormData,
): Promise<SignUpState> {
  // Honeypot: people never see this field, bots fill it in. Pretend it worked.
  if (String(formData.get(HONEYPOT) ?? '')) return { status: 'success' }
  const payload = await getPayload({ config: configPromise })
  const settings = await payload.findGlobal({ slug: 'site-settings' })
  const messages = settings.formWording

  const name = String(formData.get('name') ?? '')
    .trim()
    .slice(0, limits.name)
  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase()
  const errors: SignUpState['errors'] = {}

  if (!name) errors.name = messages.required
  if (!email) errors.email = messages.required
  else if (email.length > limits.email || !EMAIL.test(email)) errors.email = messages.email
  if (!formData.get('consent')) errors.consent = messages.consent
  const values = { consent: !!formData.get('consent'), email, name }
  if (Object.keys(errors).length) return { errors, status: 'invalid', values }

  const spam = await checkSpam(formData, 'signUp')
  if (spam === 'bot') return { status: 'success' }
  if (spam !== 'ok') return { message: messages[spam], status: 'error', values }

  try {
    const validSource = site.mailingList.sources.some((s) => s.value === source)
      ? source
      : site.mailingList.sources[0].value
    const consent = {
      consentText: settings.mailingList.consentLabel,
      consentedAt: new Date().toISOString(),
    }
    // The campaign tags they arrived with, for someone new or signing up again after leaving the
    // list; someone already on it keeps the tags they first came with
    const tags = { attribution: attributionData(attributionFrom(formData)) }

    const { docs } = await payload.find({
      collection: 'subscribers',
      limit: 1,
      where: { email: { equals: email } },
    })
    const existing = docs[0] as (Subscriber & Record<string, unknown>) | undefined

    // An item only counts when it is published (the id comes from the page, so check it)
    const itemId = attach && attachTo ? await publishedId(attach.collection, attachTo) : undefined
    const ids = (value: unknown) =>
      (Array.isArray(value) ? value : []).map((v) => (typeof v === 'object' ? v.id : v))
    const items = attach
      ? [...new Set([...ids(existing?.[attach.field]), itemId])].filter(
          (id): id is number => typeof id === 'number',
        )
      : []
    const attached = attach ? { [attach.field]: items } : {}

    if (existing && !existing.unsubscribed) {
      // Already on the list: a new item is still worth recording
      if (!attach || !itemId || ids(existing[attach.field]).length === items.length) {
        return { status: 'already' }
      }
      await payload.update({ collection: 'subscribers', data: attached, id: existing.id })
      return { status: 'success' }
    }

    const subscriber = existing
      ? await payload.update({
          collection: 'subscribers',
          data: {
            ...consent,
            ...attached,
            ...tags,
            firstName: name,
            source: validSource as Subscriber['source'],
            unsubscribed: false,
            unsubscribedAt: null,
          },
          id: existing.id,
        })
      : await payload.create({
          collection: 'subscribers',
          data: {
            ...consent,
            ...attached,
            ...tags,
            email,
            firstName: name,
            source: validSource as Subscriber['source'],
          },
        })

    // They're on the list either way, so a failed welcome email only gets logged
    await sendWelcome(subscriber, settings.welcomeEmail).catch((error) =>
      console.error('Welcome email failed', error),
    )
    return { status: 'success' }
  } catch (error) {
    console.error('Mailing list sign-up failed', error)
    return { message: settings.mailingList.errorMessage, status: 'error', values }
  }
}

async function sendWelcome(subscriber: Subscriber, wording: SiteSetting['welcomeEmail']) {
  const payload = await getPayload({ config: configPromise })
  const unsubscribe = unsubscribeUrl(subscriber.id)
  const design = await getEmailDesign(payload)
  await payload.sendEmail({
    headers: { 'List-Unsubscribe': `<${unsubscribe}>` },
    html: renderEmail(design, {
      footer: footerLink(design, unsubscribe, wording.unsubscribeLink),
      html: textToHtml(wording.text),
      preheader: wording.subject,
    }),
    subject: wording.subject,
    text: `${wording.text}\n\n${wording.unsubscribeLink}: ${unsubscribe}`,
    to: subscriber.email,
  })
}

async function publishedId(collection: string, id: number) {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: collection as CollectionSlug,
    depth: 0,
    limit: 1,
    overrideAccess: false,
    pagination: false,
    select: {},
    where: { id: { equals: id } },
  })
  return docs[0]?.id as number | undefined
}

/** The unsubscribe button: checks the signed link, then takes them off the list. */
export async function unsubscribe(formData: FormData) {
  const id = formData.get('id')
  const token = formData.get('token')
  if (!isValidUnsubscribe(id, token) || !(await allowRequest('unsubscribe'))) {
    redirect('/unsubscribe')
  }

  const payload = await getPayload({ config: configPromise })
  await payload.update({
    collection: 'subscribers',
    data: { unsubscribed: true, unsubscribedAt: new Date().toISOString() },
    id: Number(id),
  })
  redirect(`/unsubscribe?id=${id}&token=${token}`)
}
