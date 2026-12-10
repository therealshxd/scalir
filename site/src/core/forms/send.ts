import configPromise from '@payload-config'
import { redirect } from 'next/navigation'
import { getPayload, type RequestContext } from 'payload'

import { site } from '@/site.config'

import { checkPhone } from '../addresses/phone'
import { attributionFrom } from '../attribution/fields'
import { getCachedGlobal } from '../cache'
import { mainEmail } from '../contacts'
import { checkSpam, HONEYPOT } from '../spam/spam'
import { fillContactEmail, isPhoneField, readFormFields } from './fields'
import { resolveSentFrom, SENT_FROM_FIELD } from './routes'

export type FormState = {
  status: 'idle' | 'invalid' | 'success' | 'error'
  /** Errors by field name */
  errors?: Record<string, string>
  /** A message for the whole form (spam check, too many tries, something broke) */
  message?: string
  // Echoed back so the form can refill itself; React resets it after every send
  values?: Record<string, string>
}

/** An answer a site adds to the submission itself, e.g. a quote's estimate */
export type ExtraAnswer = { field: string; value: string }

/**
 * A site's last step before saving, once the answers and the spam checks have passed (a booked
 * call put in a calendar): given the form's answers, it returns more answers to save, or a message
 * for the whole form to stop there without saving.
 */
export type BeforeSave = (answers: ExtraAnswer[]) => Promise<ExtraAnswer[] | { message: string }>

/**
 * Sends a form from the form builder: checks the answers against the form's fields, then the
 * honeypot, rate limit and Turnstile or reCAPTCHA, then saves a Form submission. Saving sends the
 * form's emails (the notification to the site and the confirmation to the sender). A form on a
 * record's page (./routes.ts) records which record, and its notification goes there. The campaign
 * tags the sender arrived with are saved too (../attribution).
 *
 * Server only, never a server action itself: `extra` and what `beforeSave` returns are saved as
 * they are, so they must come from the site's own server code (a quote's answers checked against
 * its calculator), never straight from the browser. The core's own forms send through ./actions.ts;
 * a site's own action calls this.
 *
 * `context` goes to the save, so a site's own hooks on Form submissions see it (`context` in the
 * hook) inside the same transaction: e.g. an event for a CRM, saved with the submission or not at
 * all. `beforeSave` can still add to the object it was given.
 */
export async function sendForm(
  formId: number,
  formData: FormData,
  {
    extra = [],
    beforeSave,
    context,
  }: { extra?: ExtraAnswer[]; beforeSave?: BeforeSave; context?: RequestContext } = {},
): Promise<FormState> {
  // A bot filled in the hidden field. Pretend it worked.
  if (String(formData.get(HONEYPOT) ?? '')) return { status: 'success' }

  const settings = await getCachedGlobal('site-settings')()
  const wording = settings.formWording
  const general = fillContactEmail(wording.general, mainEmail(settings))
  const payload = await getPayload({ config: configPromise })

  let redirectTo: string | undefined
  let values: Record<string, string> | undefined
  try {
    const form = await payload.findByID({ collection: 'forms', depth: 0, id: formId })
    const read = readFormFields(
      form.fields,
      (name) => formData.get(name),
      wording,
      (name) => formData.getAll(name),
    )
    values = read.values
    // Phone numbers checked against the real numbering plans, and saved as +44…
    for (const answer of read.submissionData) {
      if (!isPhoneField(answer.field)) continue
      const phone = checkPhone(answer.value, read.country, site.country)
      if (phone) answer.value = phone
      else read.errors[answer.field] = wording.phone
    }
    if (Object.keys(read.errors).length) {
      return { errors: read.errors, status: 'invalid', values }
    }

    const spam = await checkSpam(formData, 'form')
    if (spam === 'bot') return { status: 'success' }
    if (spam !== 'ok') return { message: wording[spam], status: 'error', values }

    const from = await resolveSentFrom(payload, formData.get(SENT_FROM_FIELD), form.id)
    const attribution = attributionFrom(formData)
    const added = beforeSave ? await beforeSave(read.submissionData) : []
    if (!Array.isArray(added)) return { message: added.message, status: 'error', values }
    await payload.create({
      collection: 'form-submissions',
      data: {
        form: form.id,
        submissionData: [
          ...read.submissionData,
          ...[...extra, ...added].filter((a) => a.field && a.value),
        ],
        ...(from ? { [SENT_FROM_FIELD]: from.sentFrom } : {}),
        ...(attribution ? { attribution } : {}),
      },
      ...(context ? { context } : {}),
      overrideAccess: true,
    })
    if (form.confirmationType === 'redirect' && form.redirect?.url) redirectTo = form.redirect.url
  } catch (error) {
    console.error('Form submission failed', error)
    return { message: general, status: 'error', values }
  }

  // Outside the try: redirect() works by throwing
  if (redirectTo) redirect(redirectTo)
  return { status: 'success' }
}
