import configPromise from '@payload-config'
import { type CollectionSlug, getPayload } from 'payload'

import { checkPhone } from '@/core/addresses/phone'
import { getCachedGlobal } from '@/core/cache'
import { CV_MAX_BYTES, CV_MIME_TYPES } from '@/core/careers/collections'
import { sendApplicationEmails } from '@/core/careers/emails'
import type { ApplicationDoc, JobDoc } from '@/core/careers/types'
import { featureEnabled } from '@/core/features'
import { EMAIL, hasLink } from '@/core/forms/fields'
import { verifyCaptcha } from '@/core/spam/captcha'
import { CAPTCHA_ACTIONS, CAPTCHA_FIELD } from '@/core/spam/captchaField'
import { createRateLimit } from '@/core/spam/rateLimit'
import { clientIp, HONEYPOT } from '@/core/spam/spam'
import { site } from '@/site.config'

// Receives the application form (the careers module: src/core/careers/ApplicationForm.tsx) as
// multipart form data. Not found while the module is off. The core's spam checks, in their own order here: the
// rate limit first (before a CV is read into memory), then the honeypot, then
// the fields are validated again, then Turnstile or reCAPTCHA. Then it stores
// the CV in the private CVs collection, creates the application and sends the
// two emails.

// Applications have their own allowance, apart from enquiries and sign-ups
const allowApplication = createRateLimit({ limit: 5, windowMs: 10 * 60_000 })

// Typed loosely: the generated types only have these with the module
const jobs = 'jobs' as CollectionSlug
const cvs = 'cvs' as CollectionSlug
const applications = 'applications' as CollectionSlug

const CV_EXTENSIONS = /\.(pdf|doc|docx)$/i

const fail = (message: string, status = 400, fields?: Record<string, string>) =>
  Response.json({ ok: false, message, fields }, { status })

const text = (data: FormData, key: string, max: number) => {
  const value = data.get(key)
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

export async function POST(request: Request): Promise<Response> {
  if (!(await featureEnabled('careers'))) return new Response('Not found', { status: 404 })
  const ip = await clientIp()
  const formWording = async () => (await getCachedGlobal('site-settings')()).formWording
  if (!allowApplication(ip)) return fail((await formWording()).tooMany, 429)

  let data: FormData
  try {
    data = await request.formData()
  } catch {
    return fail('Your application could not be read. Please try again.')
  }

  // Honeypot: people never see this field, bots fill it in. Pretend it worked.
  if (text(data, HONEYPOT, 200)) return Response.json({ ok: true })

  const name = text(data, 'name', 100)
  const email = text(data, 'email', 255)
  // Checked against the real numbering plans, and saved as +44…
  const phone = checkPhone(text(data, 'phone', 30), site.country, site.country)
  const registrationNumber = text(data, 'registrationNumber', 32)
  const role = text(data, 'role', 20)
  const message = text(data, 'message', 2000)
  const rightToWork = data.get('rightToWork') === 'on'
  const consent = data.get('consent') === 'on'
  const cvEntry = data.get('cv')
  const cv = cvEntry instanceof File && cvEntry.size > 0 ? cvEntry : null

  const fields: Record<string, string> = {}
  if (!name) fields.name = 'Please enter your name.'
  else if (hasLink(name)) fields.name = 'Please don’t include links in your name.'
  if (!EMAIL.test(email)) fields.email = 'Please enter a valid email address.'
  if (!phone) fields.phone = 'Please enter a valid phone number.'
  if (!role) fields.role = 'Please choose a role.'
  if (!message) fields.message = 'Please tell us a little about yourself.'
  if (!rightToWork) fields.rightToWork = 'Please confirm you have the right to work in the UK.'
  if (!consent) fields.consent = 'Please tick this box so we can consider your application.'
  if (cv) {
    if (cv.size > CV_MAX_BYTES) fields.cv = 'Your CV must be 5 MB or smaller.'
    else if (!CV_EXTENSIONS.test(cv.name) || (cv.type && !CV_MIME_TYPES.includes(cv.type)))
      fields.cv = 'Please upload your CV as a PDF or Word document.'
  }
  if (Object.keys(fields).length) return fail('Please check the highlighted fields.', 400, fields)

  const payload = await getPayload({ config: configPromise })

  const captcha = await verifyCaptcha(data.get(CAPTCHA_FIELD), CAPTCHA_ACTIONS.form, ip)
  if (!captcha.ok) {
    payload.logger.info(`Spam check refused an application: ${captcha.reason}`)
    return fail((await formWording()).spam, 400)
  }

  // A specific job must still be open: the public read access only returns
  // open jobs, so a closed or expired one isn't found.
  let job: JobDoc | null = null
  if (role !== 'general') {
    job = (await payload
      .findByID({ collection: jobs, id: role, depth: 0, overrideAccess: false })
      .catch(() => null)) as JobDoc | null
    if (!job) {
      return fail(
        'Sorry, this role is no longer taking applications. Choose another role or send a general application.',
        410,
        { role: 'This role has closed.' },
      )
    }
  }
  const roleTitle = job?.title || 'General application'

  let cvId: number | undefined
  try {
    if (cv) {
      const extension = cv.name.match(CV_EXTENSIONS)?.[0].toLowerCase() || ''
      const safeName = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40)
      // Payload checks the file's contents match its type (a damaged or
      // disguised file is refused), so a bad file becomes a CV field error.
      const created = await payload
        .create({
          collection: cvs,
          data: {},
          file: {
            data: Buffer.from(await cv.arrayBuffer()),
            mimetype: cv.type || 'application/octet-stream',
            name: `cv-${safeName || 'applicant'}${extension}`,
            size: cv.size,
          },
        })
        .catch((err: { status?: number }) => {
          if (err?.status === 400) return null
          throw err
        })
      if (!created) {
        return fail('Please check the highlighted fields.', 400, {
          cv: 'We couldn’t read this file. Please upload your CV as a PDF or Word document.',
        })
      }
      cvId = created.id
    }

    const application = (await payload.create({
      collection: applications,
      data: {
        name,
        email,
        phone: phone ?? '',
        registrationNumber: registrationNumber || undefined,
        roleTitle,
        job: job?.id,
        message,
        cv: cvId,
        rightToWork,
        privacyConsent: consent,
        // The generated types only have applications with the module
      } as never,
    })) as unknown as ApplicationDoc

    // Emails never block the application: failures are logged.
    await sendApplicationEmails({ payload, application, roleTitle, hasCV: Boolean(cvId) })

    return Response.json({ ok: true })
  } catch (err) {
    payload.logger.error({ err, msg: 'Application could not be saved' })
    if (cvId) await payload.delete({ collection: cvs, id: cvId }).catch(() => {})
    return fail('Your application could not be sent. Please try again, or email us instead.', 500)
  }
}
