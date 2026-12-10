import { type CountryCode, parsePhoneNumberFromString } from 'libphonenumber-js/max'

import { looksLikePhone } from './rules'

/**
 * A phone number as +447700900123, or null when it can't be right. Written with its country code
 * (+44 7700 900123), it needs the right length for that country. Written the national way
 * (07700 900123), it's read as a real number in `country` or the site's own (a UK mobile on a form
 * from abroad), the mobile one when it could be either; failing both, a number of the right length
 * for `country` is still taken, as libphonenumber's author advises, since its digit rules can lag
 * behind new numbers. Server only: the full phone data is too big for the browser.
 */
export function checkPhone(value: string, country: string, home = 'GB'): string | null {
  const text = value.trim()
  if (!looksLikePhone(text)) return null
  const read = (as?: string) => parsePhoneNumberFromString(text, as as CountryCode | undefined)
  if (text.startsWith('+')) {
    const phone = read()
    return phone?.isPossible() ? phone.number : null
  }
  // Valid in both countries: the mobile reading first, as people give a mobile
  const valid = [...new Set([country, home])].flatMap((as) => {
    const phone = read(as)
    return phone?.isValid() ? [phone] : []
  })
  const mobile = valid.find((p) => ['MOBILE', 'FIXED_LINE_OR_MOBILE'].includes(p.getType() ?? ''))
  if (valid.length) return (mobile ?? valid[0]).number
  const phone = read(country)
  return phone?.isPossible() ? phone.number : null
}
