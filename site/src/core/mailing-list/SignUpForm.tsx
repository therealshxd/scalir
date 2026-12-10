'use client'

import Link from 'next/link'
import React, { useActionState, useId } from 'react'

import { coreUi } from '@/core.ui'
import type { SiteSetting } from '@/payload-types'
import { site } from '@/site.config'

import { contactFrom, track } from '../analytics/track'
import { AttributionField } from '../attribution/AttributionField'
import { cn } from '../cn'
import { usePrivacyDialog } from '../coming-soon/PrivacyDialog'
import { useCaptcha } from '../spam/Captcha'
import { CAPTCHA_ACTIONS, CAPTCHA_FIELD } from '../spam/captchaField'
import { Honeypot } from '../spam/Honeypot'
import { subscribe, type SignUpField, type SignUpState } from './actions'
import { samePath } from '../paths'

type Props = {
  button: string
  mailingList: SiteSetting['mailingList']
  /** Where the form is (one of site.mailingList.sources) */
  source: string
  /** The item the sign-up is for (site.mailingList.attach), e.g. the event of a "Notify me" */
  attachTo?: number
  /** Replaces the Site settings success message for this form */
  successMessage?: string | null
  /** The privacy policy link under the consent box */
  policy?: { href: string; label: string }
  labels?: { name: string; email: string }
}

/**
 * Mailing list sign-up: name, email and an unticked consent box. Saves to Subscribers after the
 * spam checks (./actions.ts).
 */
export const SignUpForm: React.FC<Props> = ({
  button,
  mailingList,
  source,
  attachTo,
  successMessage,
  policy = { href: site.privacyPolicyPath, label: 'Privacy policy' },
  labels = { email: 'Email', name: 'Name' },
}) => {
  const captcha = useCaptcha(CAPTCHA_ACTIONS.signUp)
  // On the coming soon page the policy opens as a popup, so the main site stays out of reach
  const openPrivacy = usePrivacyDialog()
  const [state, formAction, pending] = useActionState<SignUpState, FormData>(
    async (previous, data) => {
      const token = await captcha.getToken()
      if (token) data.set(CAPTCHA_FIELD, token)
      const result = await subscribe({ attachTo, source }, previous, data)
      captcha.reset()
      if (result.status === 'success') track('sign_up', { source }, contactFrom(data))
      return result
    },
    { status: 'idle' },
  )
  // Unique ids, so two sign-up forms on one page never share a label
  const id = useId()

  if (state.status === 'success' || state.status === 'already') {
    return (
      <p className={coreUi.success} role="status">
        {state.status === 'success'
          ? successMessage || mailingList.successMessage
          : mailingList.alreadySubscribedMessage}
      </p>
    )
  }

  const error = (field: SignUpField) => state.errors?.[field]
  const describedBy = (field: SignUpField) => (error(field) ? `${id}-${field}-err` : undefined)

  return (
    <form
      action={formAction}
      className="flex w-full flex-col gap-5"
      noValidate
      onFocus={captcha.prime}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label className={coreUi.label} htmlFor={`${id}-name`}>
            {labels.name}
            <span className={coreUi.required}> *</span>
          </label>
          <input
            aria-describedby={describedBy('name')}
            aria-invalid={!!error('name')}
            autoComplete="name"
            className={coreUi.input}
            defaultValue={state.values?.name}
            id={`${id}-name`}
            maxLength={100}
            name="name"
          />
          {error('name') && (
            <p className={coreUi.error} id={`${id}-name-err`}>
              {error('name')}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <label className={coreUi.label} htmlFor={`${id}-email`}>
            {labels.email}
            <span className={coreUi.required}> *</span>
          </label>
          <input
            aria-describedby={describedBy('email')}
            aria-invalid={!!error('email')}
            autoComplete="email"
            className={coreUi.input}
            defaultValue={state.values?.email}
            id={`${id}-email`}
            maxLength={255}
            name="email"
            placeholder="you@example.com"
            type="email"
          />
          {error('email') && (
            <p className={coreUi.error} id={`${id}-email-err`}>
              {error('email')}
            </p>
          )}
        </div>
      </div>
      <Honeypot />
      <AttributionField />
      <div className="flex flex-col gap-2">
        <label className={cn('flex cursor-pointer items-start gap-3 text-sm', coreUi.muted)}>
          <input
            aria-describedby={describedBy('consent')}
            aria-invalid={!!error('consent')}
            className={cn('mt-0.5 shrink-0', coreUi.checkbox)}
            defaultChecked={state.values?.consent}
            name="consent"
            type="checkbox"
          />
          <span>{mailingList.consentLabel}</span>
        </label>
        <Link
          className={cn('ml-8 self-start text-sm', coreUi.link)}
          href={policy.href}
          onClick={(event) => {
            if (!openPrivacy || !samePath(policy.href, site.privacyPolicyPath)) return
            event.preventDefault()
            openPrivacy()
          }}
        >
          {policy.label}
        </Link>
        {error('consent') && (
          <p className={coreUi.error} id={`${id}-consent-err`}>
            {error('consent')}
          </p>
        )}
      </div>
      {captcha.widget}
      {state.status === 'error' && (
        <p className={coreUi.error} role="alert">
          {state.message || mailingList.errorMessage}
        </p>
      )}
      <button
        className={cn(coreUi.button, 'w-full sm:w-auto sm:self-start')}
        disabled={pending}
        type="submit"
      >
        {button}
      </button>
      {captcha.notice}
    </form>
  )
}
