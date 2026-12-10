import crypto from 'crypto'
import * as OTPAuth from 'otpauth'

// The codes behind two-factor log-in: authenticator app codes (TOTP, RFC 6238, as Google
// Authenticator, Microsoft Authenticator and 1Password make them), six-digit codes sent by email,
// and single-use recovery codes. Emailed and recovery codes are kept only as keyed hashes
// (HMAC with a key from PAYLOAD_SECRET), so a copy of the database alone can't be used to try them
// offline.

const PERIOD = 30
const DIGITS = 6
const RECOVERY_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ' // Crockford base 32: no I, L, O, U

export const RECOVERY_CODE_COUNT = 10

/** A new authenticator app secret (160 bits, base 32 as apps take it). */
export const newAppSecret = () => new OTPAuth.Secret({ size: 20 }).base32

const totp = (secret: string, issuer = '', label = '') =>
  new OTPAuth.TOTP({
    algorithm: 'SHA1',
    digits: DIGITS,
    issuer,
    label,
    period: PERIOD,
    secret: OTPAuth.Secret.fromBase32(secret),
  })

/** The otpauth:// address an authenticator app reads from the QR code. */
export const appUri = (secret: string, issuer: string, label: string) =>
  totp(secret, issuer, label).toString()

/** The secret in groups of four, for typing into an app by hand. */
export const spacedSecret = (secret: string) => secret.replace(/(.{4})(?=.)/g, '$1 ')

/** A code from the app for `secret` (tests and set-up checks). */
export const appCodeAt = (secret: string, now = Date.now()) =>
  totp(secret).generate({ timestamp: now })

/** A code from the app: right (with its time step to save), right but already used, or wrong. */
export type AppCodeCheck = { step: number } | 'used' | null

/**
 * Checks a code from the app: right for this 30 seconds or the ones either side (phone clocks
 * drift), and newer than `lastStep`, the last code it accepted, so a code seen over someone's
 * shoulder can't be used again.
 */
export function checkAppCode(
  secret: string,
  code: string,
  lastStep: number | null | undefined,
  now = Date.now(),
): AppCodeCheck {
  const token = code.replace(/\s/g, '')
  if (!new RegExp(`^\\d{${DIGITS}}$`).test(token)) return null
  const delta = totp(secret).validate({ timestamp: now, token, window: 1 })
  if (delta === null) return null
  const step = Math.floor(now / 1000 / PERIOD) + delta
  if (typeof lastStep === 'number' && step <= lastStep) return 'used'
  return { step }
}

/** A six-digit code to email. */
export const newEmailCode = () =>
  crypto
    .randomInt(0, 10 ** DIGITS)
    .toString()
    .padStart(DIGITS, '0')

/** Ten recovery codes like 7KQ4M-X2T9P (50 bits each). */
export const newRecoveryCodes = () =>
  Array.from({ length: RECOVERY_CODE_COUNT }, () => {
    const bytes = crypto.randomBytes(10)
    // 256 is a multiple of 32, so every character is equally likely
    const chars = Array.from(bytes, (b) => RECOVERY_ALPHABET[b % 32]).join('')
    return `${chars.slice(0, 5)}-${chars.slice(5)}`
  })

/** A typed recovery code as it was made: capitals, no spaces or dashes, O as 0, I and L as 1. */
export const normaliseRecoveryCode = (code: string) =>
  code.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')

const hashKey = () => {
  const secret = process.env.PAYLOAD_SECRET
  if (!secret) throw new Error('PAYLOAD_SECRET is required for two-factor codes')
  return crypto.createHash('sha256').update(`two-factor-codes:${secret}`).digest()
}

/** The keyed hash an emailed or recovery code is kept as. */
export const hashCode = (code: string) =>
  crypto.createHmac('sha256', hashKey()).update(code).digest('hex')

/** Whether `code` hashes to `hash`, compared in constant time. */
export const matchesHash = (code: string, hash: string | null | undefined) => {
  if (!hash) return false
  const a = Buffer.from(hashCode(code), 'hex')
  const b = Buffer.from(hash, 'hex')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}
