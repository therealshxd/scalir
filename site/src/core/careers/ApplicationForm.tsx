'use client'

import { ArrowRight, Loader2 } from 'lucide-react'
import React, { useState, type FormEvent } from 'react'

import { coreUi } from '@/core.ui'
import { site } from '@/site.config'

import { looksLikePhone } from '../addresses/rules'
import { track } from '../analytics/track'
import { cn } from '../cn'
import { useCaptcha } from '../spam/Captcha'
import { CAPTCHA_ACTIONS, CAPTCHA_FIELD } from '../spam/captchaField'
import { Honeypot } from '../spam/Honeypot'
import type { ApplicationFormText } from './types'
import { EMAIL } from '../forms/fields'

export type { ApplicationFormText } from './types'

const qualification = site.careers?.qualification ?? null

/** The mark after a required field's label (`coreUi.required`). */
const Required = () => (
  <span aria-hidden="true" className={coreUi.required}>
    {' '}
    *
  </span>
)

const CV_EXTENSIONS = /\.(pdf|doc|docx)$/i
const CV_MAX_BYTES = 5 * 1024 * 1024

const check = (data: FormData, fixedRole: boolean) => {
  const value = (k: string) => String(data.get(k) ?? '').trim()
  const errors: Record<string, string> = {}
  if (!value('name')) errors.name = 'Please enter your name.'
  if (!EMAIL.test(value('email'))) errors.email = 'Please enter a valid email address.'
  if (!looksLikePhone(value('phone'))) errors.phone = 'Please enter a valid phone number.'
  if (!fixedRole && !value('role')) errors.role = 'Please choose a role.'
  if (!value('message')) errors.message = 'Please tell us a little about yourself.'
  const cv = data.get('cv')
  if (cv instanceof File && cv.size > 0) {
    if (cv.size > CV_MAX_BYTES) errors.cv = 'Your CV must be 5 MB or smaller.'
    else if (!CV_EXTENSIONS.test(cv.name))
      errors.cv = 'Please upload your CV as a PDF or Word document.'
  }
  if (data.get('rightToWork') !== 'on')
    errors.rightToWork = 'Please confirm you have the right to work in the UK.'
  if (data.get('consent') !== 'on')
    errors.consent = 'Please tick this box so we can consider your application.'
  return errors
}

/**
 * The job application form (the careers module), drawn with the site's form classes
 * (src/core.ui.ts): name, email, phone, the role, a licence number (site.config.ts), CV, a message,
 * right to work and consent. Posts to /next/apply. With `job` set (job pages) the role is fixed;
 * otherwise the applicant picks an open role or a general application.
 */
export const ApplicationForm: React.FC<{
  prefix?: string
  job?: { id: number | string; title: string } | null
  roles?: { id: number | string; title: string }[]
  text?: ApplicationFormText | null
}> = ({ prefix = 'apply', job, roles = [], text }) => {
  const captcha = useCaptcha(CAPTCHA_ACTIONS.form)
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    if (job) data.set('role', String(job.id))
    setError('')

    const found = check(data, Boolean(job))
    setErrors(found)
    if (Object.keys(found).length) {
      form.querySelector<HTMLElement>(`#${prefix}-${Object.keys(found)[0]}`)?.focus()
      return
    }

    setBusy(true)
    try {
      const token = await captcha.getToken()
      if (token) data.set(CAPTCHA_FIELD, token)
      const res = await fetch('/next/apply', { method: 'POST', body: data })
      captcha.reset()
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        message?: string
        fields?: Record<string, string>
      }
      if (!res.ok || !body.ok) {
        if (body.fields) setErrors(body.fields)
        setError(body.message || 'Your application could not be sent. Please try again.')
        return
      }
      form.reset()
      setErrors({})
      setSuccess(true)
      track('application', { role: job?.title ?? 'Chosen on the form' })
    } catch {
      setError('Your application could not be sent. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  if (success) {
    return (
      <div className={coreUi.success} role="status">
        <h3>{text?.successHeading || 'Thank you for applying.'}</h3>
        {text?.successText && <p>{text.successText}</p>}
        <button
          className={cn(coreUi.button, 'self-start')}
          onClick={() => setSuccess(false)}
          type="button"
        >
          Send another application <ArrowRight />
        </button>
      </div>
    )
  }

  const id = (name: string) => `${prefix}-${name}`
  const describe = (name: string, hint?: boolean) =>
    [errors[name] && `${id(name)}-error`, hint && `${id(name)}-hint`].filter(Boolean).join(' ') ||
    undefined
  const errorFor = (name: string) =>
    errors[name] && (
      <span className={coreUi.error} id={`${id(name)}-error`}>
        {errors[name]}
      </span>
    )
  const input = (
    name: string,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement>,
    required = true,
  ) => (
    <div className="flex flex-col gap-2">
      <label className={coreUi.label} htmlFor={id(name)}>
        {label}
        {required && <Required />}
      </label>
      <input
        aria-describedby={describe(name)}
        aria-invalid={Boolean(errors[name])}
        className={coreUi.input}
        id={id(name)}
        name={name}
        required={required}
        {...props}
      />
      {errorFor(name)}
    </div>
  )
  const tick = (name: string, label: string) => (
    <div className="flex flex-col gap-2 sm:col-span-2">
      <label className="flex cursor-pointer items-start gap-3 text-sm" htmlFor={id(name)}>
        <input
          aria-describedby={describe(name)}
          aria-invalid={Boolean(errors[name])}
          className={cn('mt-0.5 shrink-0', coreUi.checkbox)}
          id={id(name)}
          name={name}
          required
          type="checkbox"
        />
        <span>{label}</span>
      </label>
      {errorFor(name)}
    </div>
  )

  return (
    <form aria-label="Job application" noValidate onFocus={captcha.prime} onSubmit={onSubmit}>
      <Honeypot />
      <div className="grid gap-5 sm:grid-cols-2">
        {input('name', 'Name', { autoComplete: 'name', maxLength: 100 })}
        {input('email', 'Email address', { autoComplete: 'email', maxLength: 255, type: 'email' })}
        {input('phone', 'Phone number', { autoComplete: 'tel', maxLength: 30, type: 'tel' })}
        {job ? (
          <div className="flex flex-col gap-2">
            <label className={coreUi.label} htmlFor={id('role-fixed')}>
              Role applying for
            </label>
            <input
              className={coreUi.input}
              defaultValue={job.title}
              id={id('role-fixed')}
              readOnly
              type="text"
            />
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <label className={coreUi.label} htmlFor={id('role')}>
              Role applying for
              <Required />
            </label>
            <select
              aria-describedby={describe('role')}
              aria-invalid={Boolean(errors.role)}
              className={coreUi.input}
              defaultValue=""
              id={id('role')}
              name="role"
              required
            >
              <option disabled value="">
                Select a role
              </option>
              {roles.map((r) => (
                <option key={r.id} value={String(r.id)}>
                  {r.title}
                </option>
              ))}
              <option value="general">General application</option>
            </select>
            {errorFor('role')}
          </div>
        )}
        {qualification &&
          input(
            'registrationNumber',
            qualification.numberLabel,
            { maxLength: 32, autoComplete: 'off' },
            false,
          )}
        <div className="flex flex-col gap-2">
          <label className={coreUi.label} htmlFor={id('cv')}>
            CV
          </label>
          <input
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            aria-describedby={describe('cv', true)}
            aria-invalid={Boolean(errors.cv)}
            className={cn('job-cv', coreUi.input)}
            id={id('cv')}
            name="cv"
            type="file"
          />
          <span className={cn('text-xs', coreUi.muted)} id={`${id('cv')}-hint`}>
            Optional. PDF or Word, up to 5 MB.
          </span>
          {errorFor('cv')}
        </div>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <label className={coreUi.label} htmlFor={id('message')}>
            Tell us about yourself
            <Required />
          </label>
          <textarea
            aria-describedby={describe('message')}
            aria-invalid={Boolean(errors.message)}
            className={coreUi.input}
            id={id('message')}
            maxLength={2000}
            name="message"
            placeholder={text?.messagePlaceholder || undefined}
            required
            rows={6}
          />
          {errorFor('message')}
        </div>
        {tick('rightToWork', text?.rightToWorkLabel || 'I have the right to work in the UK.')}
        {tick(
          'consent',
          text?.consentLabel || 'I agree to my details being kept to consider my application.',
        )}
      </div>
      <div className="mt-6 flex flex-col gap-4">
        {text?.privacyNote && <p className={cn('text-xs', coreUi.muted)}>{text.privacyNote}</p>}
        {captcha.widget}
        {captcha.notice}
        {error && (
          <p className={coreUi.error} role="alert">
            {error}
          </p>
        )}
        <button
          className={cn(coreUi.button, 'w-full md:w-auto md:self-start')}
          disabled={busy}
          type="submit"
        >
          {busy ? (
            <>
              <Loader2 className="animate-spin" /> Sending application…
            </>
          ) : (
            <>
              {text?.submitLabel || 'Send application'} <ArrowRight />
            </>
          )}
        </button>
      </div>
    </form>
  )
}
