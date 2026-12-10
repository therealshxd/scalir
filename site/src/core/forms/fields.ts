import type { Form, SiteSetting } from '@/payload-types'
import { site } from '@/site.config'

import {
  checkAddressLine,
  checkPostcode,
  checkTown,
  countryFrom,
  isAddressLineField,
  looksLikePhone,
  isCountryField,
  isPostcodeField,
  isTownField,
} from '../addresses/rules'

import { SELECT_MANY } from './selectMany'

export type FormWording = SiteSetting['formWording']

/**
 * Between the answers of a "Select several" field while a form is being checked and refilled (an
 * option's value may hold a comma). They are saved with a comma and a space between them.
 */
export const SEVERAL = '\n'

/**
 * A form builder field as the core reads it. Loose on purpose: each site switches the plugin's
 * field types on or off (`corePlugins({ formFields })`), and the core has to compile either way.
 */
export type FormField = {
  blockType: string
  id?: string | null
  name?: string
  label?: string | null
  required?: boolean | null
  width?: number | null
  /** Text and select fields: shown in the empty field (a select's first line) */
  placeholder?: string | null
  options?: { label: string; value: string }[] | null
}

// Payload's own rule for an email field, so nothing passes here and then fails when it's saved. It
// takes an apostrophe, a plus and an ampersand, and refuses address separators: mail software reads
// john,smith@gmail.com as smith@gmail.com, someone else
export const EMAIL =
  /^(?!.*\.\.)[\w!#$%&'*+/=?^`{|}~-](?:[\w!#$%&'*+/=?^`{|}~.-]*[\w!#$%&'*+/=?^`{|}~-])?@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/i
const HTTPS = /^https:\/\/\S+$/
/** Text fields named like "mixUrl" are checked as links. */
export const isUrlField = (name: string) => /url$/i.test(name)
/** Text fields named "phone", "tel", "telephone" or "mobile" (with "Number" after or not) are phone numbers. */
export const isPhoneField = (name: string) =>
  /^(phone|tel|telephone|mobile)([_-]?number)?$/i.test(name)
/** Text fields named like "name" or "artistName": a link there is a spammer's. */
const isNameField = (name: string) => /name$/i.test(name)

// A web address or markup. Not a bare domain: "Booking.com Ltd" is a real company name
const LINK = /https?:\/\/|www\.|<[a-z/!]|\[url/i
/** Looks like a link or markup: a spammer's, in a field meant for a name. */
export const hasLink = (value: string) => LINK.test(value)

// Generous ceilings so a filled-in form stays sane
const maxLength = { email: 255, text: 500, textarea: 5000 }

/**
 * "{email}" in a message becomes the contact email. With none set, the clause holding it is left
 * off ("Please try again, or email us at {email}." becomes "Please try again.").
 */
export function fillContactEmail(text: string, email: string | null | undefined) {
  if (email) return text.replaceAll('{email}', email)
  return text.replace(/,[^,.]*\{email\}[^.]*/g, '').replaceAll('{email}', '')
}

/**
 * Checks what someone sent against a form's own fields (required, email, link, listed options,
 * and by name: phone numbers in shape, postcodes for the form's country or the site's, address
 * lines and towns) and returns the errors by field name, the answers to save, the values to refill
 * the form and the country it used. Anything not on the form is ignored. Phone numbers are checked
 * properly on the server (../addresses/phone.ts, in ./actions.ts). `getAll` gives every value sent
 * under a name, for a field where several can be chosen; without it such a field reads one.
 */
export function readFormFields(
  fields: Form['fields'],
  get: (name: string) => FormDataEntryValue | null,
  wording: FormWording,
  getAll?: (name: string) => FormDataEntryValue[],
) {
  const errors: Record<string, string> = {}
  const values: Record<string, string> = {}
  const submissionData: { field: string; value: string }[] = []

  // The country an address is in: the form's own country field, or else the site's
  const countryField = ((fields ?? []) as FormField[]).find(
    (f) => f.name && isCountryField(f.name),
  )?.name
  const country = countryFrom(countryField ? String(get(countryField) ?? '') : '', site.country)

  for (const field of (fields ?? []) as FormField[]) {
    if (field.blockType === 'message' || !field.name) continue
    const raw = get(field.name)
    const several = field.blockType === SELECT_MANY
    const value = several
      ? chosen(getAll ? getAll(field.name) : [raw])
      : field.blockType === 'checkbox'
        ? raw
          ? 'Yes'
          : ''
        : typeof raw === 'string'
          ? raw.trim()
          : ''
    values[field.name] = value
    const error = fieldError({ ...field, name: field.name }, value, wording, country)
    if (error) errors[field.name] = error
    else if (value) {
      submissionData.push({
        field: field.name,
        value: several ? value.split(SEVERAL).join(', ') : tidy(field.name, value, country),
      })
    }
  }

  return { country, errors, submissionData, values }
}

/** The answers ticked in a "Select several" field: each once, in the order sent. */
const chosen = (sent: (FormDataEntryValue | null)[]) =>
  [
    ...new Set(
      sent
        .filter((value): value is string => typeof value === 'string')
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  ].join(SEVERAL)

/** A postcode saved as it's usually written (sw1a1aa becomes SW1A 1AA). */
const tidy = (name: string, value: string, country: string) =>
  isPostcodeField(name) ? (checkPostcode(value, country) ?? value) : value

function fieldError(
  field: FormField & { name: string },
  value: string,
  wording: FormWording,
  country: string,
) {
  if (!value) return field.required ? wording.required : undefined
  switch (field.blockType) {
    case 'email':
      return value.length > maxLength.email || !EMAIL.test(value) ? wording.email : undefined
    // Answers are read trimmed, so an option typed in the admin with a stray space still counts
    case 'select':
    case 'radio':
      return field.options?.some((o) => o.value?.trim() === value) ? undefined : wording.required
    case SELECT_MANY:
      return value
        .split(SEVERAL)
        .every((one) => field.options?.some((o) => o.value?.trim() === one))
        ? undefined
        : wording.required
    case 'number':
      return Number.isFinite(Number(value)) ? undefined : wording.required
    case 'date':
      return /^\d{4}-\d{2}-\d{2}$/.test(value) ? undefined : wording.required
    case 'textarea':
      return value.length > maxLength.textarea ? wording.required : undefined
    case 'text':
      if (isUrlField(field.name) && !HTTPS.test(value)) return wording.url
      if (isPhoneField(field.name) && !looksLikePhone(value)) return wording.phone
      if (isPostcodeField(field.name) && !checkPostcode(value, country)) return wording.postcode
      if (isAddressLineField(field.name) && !checkAddressLine(value)) return wording.address
      if (isTownField(field.name) && !checkTown(value)) return wording.town
      if (isNameField(field.name) && hasLink(value)) return wording.noLinks
      return value.length > maxLength.text ? wording.required : undefined
    default:
      return undefined
  }
}
