// Address and phone rules for forms (src/core/forms/fields.ts) and, with the shop, checkout and
// account addresses. Each check returns the value tidied up to save, or null when it can't be
// right. Phone numbers are checked properly on the server only (./phone.ts), so pages don't
// download the phone data. No server code: forms in the browser use these too.

/**
 * A phone number's shape, the first check (also in the browser): digits, spaces, dots, hyphens and
 * brackets, 7 to 15 digits, maybe a + first, e.g. "(020) 7946 0018".
 */
export const looksLikePhone = (value: string) => {
  const digits = value.replace(/\D/g, '').length
  return /^[+(\d][\d\s().-]*$/.test(value.trim()) && digits >= 7 && digits <= 15
}

// The UK's shape (also Guernsey, Jersey and the Isle of Man): outward code, then digit and two letters
const UK =
  /^(GIR0AA|[A-PR-UWYZ](\d{1,2}|[A-HK-Y]\d[\dABEHMNPRV-Y]?|\d[A-HJKPS-UW])\d[ABD-HJLNP-UW-Z]{2})$/
const UK_LIKE = new Set(['GB', 'GG', 'IM', 'JE'])

const POSTCODES: Record<string, RegExp> = {
  IE: /^([AC-FHKNPRTV-Y]\d{2}|D6W)[\dAC-FHKNPRTV-Y]{4}$/, // Eircode
  US: /^\d{5}(\d{4})?$/,
  CA: /^[A-CEGHJ-NPR-TVXY]\d[A-CEGHJ-NPR-TV-Z]\d[A-CEGHJ-NPR-TV-Z]\d$/,
}

/**
 * A postcode in its country's shape, as it's usually written (SW1A 1AA, D02 X285, 90210-1234).
 * Countries without a rule here take 2 to 10 letters, digits, spaces and hyphens.
 */
export function checkPostcode(value: string, country: string): string | null {
  const text = value.trim().toUpperCase().replace(/\s+/g, ' ')
  const bare = text.replace(/[\s-]/g, '')
  if (UK_LIKE.has(country)) {
    return UK.test(bare) ? `${bare.slice(0, -3)} ${bare.slice(-3)}` : null
  }
  const rule = POSTCODES[country]
  if (rule) {
    if (!rule.test(bare)) return null
    if (country === 'US') return bare.length > 5 ? `${bare.slice(0, 5)}-${bare.slice(5)}` : bare
    return `${bare.slice(0, 3)} ${bare.slice(3)}`
  }
  return /^[A-Z\d][A-Z\d -]{1,9}$/.test(text) ? text : null
}

/** An address line with something in it: at least three characters, some of them letters or digits. */
export const checkAddressLine = (value: string) =>
  value.trim().length >= 3 && /[\p{L}\p{N}]/u.test(value)

/** A town or city: at least two characters, with letters. */
export const checkTown = (value: string) => value.trim().length >= 2 && /\p{L}/u.test(value)

const regions = new Intl.DisplayNames(['en'], { type: 'region' })
// Codes Intl knows that aren't countries an address can be in
const NOT_COUNTRIES = new Set(['EU', 'EZ', 'QO', 'UN', 'ZZ'])

/**
 * The country an address is in, from a form's country field: a real two-letter code (UK, which
 * many lists use, read as GB), or else `fallback` (the site's own country).
 */
export function countryFrom(value: string | null | undefined, fallback: string) {
  const code = (value ?? '').trim().toUpperCase()
  const iso = code === 'UK' ? 'GB' : code
  const known = /^[A-Z]{2}$/.test(iso) && !NOT_COUNTRIES.has(iso) && regions.of(iso) !== iso
  return known ? iso : fallback
}

// Form fields by name (the form builder's "Name"), so a form only has to name them as people
// usually do: line1, address or addressLine1; line2; town or city; postcode, postalCode or zip
/** The first line of an address: where address suggestions show. */
export const isAddressLineField = (name: string) =>
  /^(line[_-]?1|address|address[_-]?line[_-]?1|street[_-]?address)$/i.test(name)
export const isAddressLine2Field = (name: string) =>
  /^(line[_-]?2|address[_-]?line[_-]?2)$/i.test(name)
export const isTownField = (name: string) => /^(town|city|town[_-]?or[_-]?city)$/i.test(name)
export const isPostcodeField = (name: string) =>
  /^(postcode|post[_-]?code|postal[_-]?code|zip|zip[_-]?code)$/i.test(name)
export const isCountryField = (name: string) => /^country([_-]?code)?$/i.test(name)
