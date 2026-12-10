'use client'

import React, { useActionState, useEffect, useId, useRef } from 'react'

import { coreUi } from '@/core.ui'
import type { Form } from '@/payload-types'
import { site } from '@/site.config'

import {
  countryFrom,
  isAddressLine2Field,
  isAddressLineField,
  isCountryField,
  isPostcodeField,
  isTownField,
} from '../addresses/rules'
import { contactFrom, track, type TrackEvent } from '../analytics/track'
import { AttributionField } from '../attribution/AttributionField'
import { cn } from '../cn'
import { useCaptcha } from '../spam/Captcha'
import { CAPTCHA_ACTIONS, CAPTCHA_FIELD } from '../spam/captchaField'
import { AddressLookup } from '../maps/AddressLookup'
import { Honeypot } from '../spam/Honeypot'
import { type FormField, isPhoneField, isUrlField, SEVERAL } from './fields'
import { Select } from './Select'
import { SELECT_MANY } from './selectMany'
import { SENT_FROM_FIELD } from './sentFrom'

import { submitForm, type FormState } from './actions'

type Props = {
  formId: number
  /** For analytics: which form was sent */
  formTitle: string
  fields: NonNullable<Form['fields']>
  /** Message blocks among the fields, drawn on the server, by position */
  messages: Record<number, React.ReactNode>
  footnote?: React.ReactNode
  confirmation: React.ReactNode
  submitLabel: string
  selectLabel: string
  /** The record the form is sent from ("artists:12"), checked again on the server */
  sentFrom?: string
  /** Address suggestions on an address's first line (Google Maps on, with its lookup key) */
  addressLookup?: boolean
  /**
   * A site's own server action in place of the core's (./actions.ts), e.g. a quote that adds its
   * answers: it checks what it adds itself and saves through ./send.ts
   */
  submit?: (previous: FormState, data: FormData) => Promise<FormState>
  /** Called with what was sent once it has been saved, e.g. to open a booking calendar */
  onSent?: (data: FormData) => void
  /** The analytics event sent once it is saved (none with null) */
  event?: TrackEvent | null
  /** What the fields start with, by name, e.g. the name and email from a form sent just before */
  initialValues?: Record<string, string>
  /**
   * The site's own part of the form, after the fields and before the button (sent with them), e.g.
   * a choice between booking a call and sending an enquiry, and the call's time
   */
  beforeSubmit?: React.ReactNode
}

const inputType = (field: FormField & { name: string }) => {
  switch (field.blockType) {
    case 'email':
      return 'email'
    case 'date':
      return 'date'
    case 'number':
      return 'number'
    default:
      return isUrlField(field.name) ? 'url' : isPhoneField(field.name) ? 'tel' : 'text'
  }
}

/** What browsers may fill a field in with, by its type and name. */
const autoCompleteFor = (field: FormField & { name: string }) => {
  if (field.blockType === 'email') return 'email'
  if (field.name === 'name') return 'name'
  if (isPhoneField(field.name)) return 'tel'
  if (isAddressLineField(field.name)) return 'address-line1'
  if (isAddressLine2Field(field.name)) return 'address-line2'
  if (isTownField(field.name)) return 'address-level2'
  if (isPostcodeField(field.name)) return 'postal-code'
  return undefined
}

/** A field in the design's own wrapper, where it has one (`coreUi.control`). */
const control = (field: React.ReactNode) =>
  coreUi.control ? <span className={coreUi.control}>{field}</span> : field

/** The fields, the honeypot and the spam check; checked and saved on the server (./actions.ts). */
export function FormView({
  formId,
  formTitle,
  fields,
  messages,
  footnote,
  confirmation,
  submitLabel,
  selectLabel,
  sentFrom,
  addressLookup = false,
  submit,
  onSent,
  event = 'form_submit',
  initialValues,
  beforeSubmit,
}: Props) {
  const id = useId()
  const formRef = useRef<HTMLFormElement>(null)
  // Suggestions fill the address's other parts, so only on a form that has them: a single
  // "address" field for the whole address keeps what's typed
  const lookupHere =
    addressLookup &&
    (fields as FormField[]).some((f) => f.name && (isTownField(f.name) || isPostcodeField(f.name)))
  // Suggestions are for the country chosen in the form, or else the site's own
  const lookupCountry = () => {
    const field = Array.from(formRef.current?.elements ?? []).find(
      (el): el is HTMLSelectElement | HTMLInputElement =>
        (el instanceof HTMLSelectElement || el instanceof HTMLInputElement) &&
        isCountryField(el.name),
    )
    return countryFrom(field?.value, site.country)
  }
  const captcha = useCaptcha(CAPTCHA_ACTIONS.form)
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (previous, data) => {
      const token = await captcha.getToken()
      if (token) data.set(CAPTCHA_FIELD, token)
      const result = await (submit ?? submitForm.bind(null, formId))(previous, data)
      captcha.reset()
      if (result.status === 'success') {
        if (event) track(event, { form: formTitle }, contactFrom(data))
        onSent?.(data)
      }
      return result
    },
    { status: 'idle' },
  )

  // Sent with answers to fix: focus goes to the first of them, so someone on a keyboard or a
  // screen reader hears which field and why (its message is tied to it). Sending disables the
  // button, which otherwise drops focus back to the page with nothing said
  useEffect(() => {
    if (state.status !== 'invalid' || !state.errors) return
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [state])

  if (state.status === 'success') {
    return (
      <div className={coreUi.success} role="status">
        {confirmation}
      </div>
    )
  }

  return (
    <form
      action={formAction}
      className="grid gap-6 md:grid-cols-2"
      noValidate
      onFocus={captcha.prime}
      ref={formRef}
    >
      {(fields as FormField[]).map((field, i) => {
        if (field.blockType === 'message' || !field.name) {
          return messages[i] ? (
            <React.Fragment key={field.id ?? i}>{messages[i]}</React.Fragment>
          ) : null
        }
        const name = field.name
        const fieldId = `${id}-${field.name}`
        const err = state.errors?.[field.name]
        const value = state.values?.[field.name] ?? initialValues?.[field.name]
        const full = field.blockType === 'textarea' || (field.width ?? 100) > 50
        // One answer from a list, or several
        const several = field.blockType === SELECT_MANY
        const choice = several || field.blockType === 'select' || field.blockType === 'radio'
        const common = {
          'aria-describedby': err ? `${fieldId}-err` : undefined,
          'aria-invalid': !!err,
          id: fieldId,
          name: field.name,
        }
        const error = err && (
          <p className={coreUi.error} id={`${fieldId}-err`}>
            {err}
          </p>
        )

        if (field.blockType === 'checkbox') {
          return (
            <div className="flex flex-col gap-2 md:col-span-2" key={field.id ?? i}>
              <label className={cn('flex cursor-pointer items-start gap-3 text-sm', coreUi.muted)}>
                <input
                  {...common}
                  className={cn('mt-0.5 shrink-0', coreUi.checkbox)}
                  defaultChecked={!!value}
                  type="checkbox"
                />
                <span>
                  {field.label}
                  {field.required && <span className={coreUi.required}> *</span>}
                </span>
              </label>
              {error}
            </div>
          )
        }

        return (
          <div className={cn('flex flex-col gap-2', full && 'md:col-span-2')} key={field.id ?? i}>
            <label className={coreUi.label} htmlFor={fieldId} id={`${fieldId}-label`}>
              {field.label}
              {field.required && <span className={coreUi.required}> *</span>}
            </label>
            {field.blockType === 'textarea' ? (
              control(
                <textarea {...common} className={coreUi.input} defaultValue={value} rows={5} />,
              )
            ) : choice && coreUi.select ? (
              // The design's own drop-down with a mouse, the system's on a phone (./Select.tsx).
              // Keyed on the value so a refill after an error picks the right options
              <Select
                base={coreUi.select}
                className={coreUi.control}
                defaultValue={value ? value.split(SEVERAL) : []}
                describedBy={common['aria-describedby']}
                id={fieldId}
                inputClassName={coreUi.input}
                invalid={!!err}
                key={value}
                labelId={`${fieldId}-label`}
                multiple={several}
                name={name}
                options={field.options ?? []}
                placeholder={field.placeholder || selectLabel}
                required={!!field.required}
                tagClassName={coreUi.selectTag}
              />
            ) : choice ? (
              control(
                <select
                  {...common}
                  className={coreUi.input}
                  defaultValue={several ? (value ? value.split(SEVERAL) : []) : (value ?? '')}
                  key={value}
                  multiple={several}
                >
                  {!several && (
                    <option disabled value="">
                      {field.placeholder || selectLabel}
                    </option>
                  )}
                  {field.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>,
              )
            ) : lookupHere && field.blockType === 'text' && isAddressLineField(name) ? (
              control(
                <AddressLookup
                  {...common}
                  autoComplete="address-line1"
                  className={coreUi.input}
                  country={lookupCountry}
                  defaultValue={value}
                  placeholder={field.placeholder ?? undefined}
                  type="text"
                />,
              )
            ) : (
              control(
                <input
                  {...common}
                  autoComplete={autoCompleteFor({ ...field, name })}
                  className={coreUi.input}
                  defaultValue={value}
                  placeholder={field.placeholder ?? undefined}
                  type={inputType({ ...field, name })}
                />,
              )
            )}
            {error}
          </div>
        )
      })}
      {beforeSubmit && <div className="md:col-span-2">{beforeSubmit}</div>}
      <Honeypot />
      <AttributionField />
      {sentFrom && <input name={SENT_FROM_FIELD} type="hidden" value={sentFrom} />}
      <div className="flex flex-col gap-4 md:col-span-2">
        {captcha.widget}
        {state.status === 'error' && state.message && (
          <p className={coreUi.error} role="alert">
            {state.message}
          </p>
        )}
        <button
          className={cn(coreUi.button, 'w-full md:w-auto md:self-start')}
          disabled={pending}
          type="submit"
        >
          {submitLabel}
        </button>
        {footnote && <div className={cn('text-sm', coreUi.muted)}>{footnote}</div>}
        {captcha.notice}
      </div>
    </form>
  )
}
