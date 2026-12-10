import type { TextField } from 'payload'

/** A required piece of fixed wording with its default. */
export const wording = (name: string, defaultValue: string, description?: string): TextField => ({
  name,
  type: 'text',
  admin: description ? { description } : undefined,
  defaultValue,
  required: true,
})

/** A text field check: empty, or matching the pattern. */
export const pattern = (re: RegExp, message: string) => (value: unknown) =>
  !value || (typeof value === 'string' && re.test(value.trim())) || message

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** "07407 847917" or "+44 (0)7407 847917" → "+447407847917": UK numbers in international format for tel: links. */
export const toDialNumber = (display: string) => {
  // "+44 (0)7407…": the bracketed 0 is dropped when dialling from abroad, so never dialled
  const digits = display.replace(/\(0\)/g, '').replace(/[^\d+]/g, '')
  if (digits.startsWith('+')) return digits
  if (digits.startsWith('00')) return `+${digits.slice(2)}`
  if (digits.startsWith('0')) return `+44${digits.slice(1)}`
  return digits
}
