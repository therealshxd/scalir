import crypto from 'crypto'
import type { TextField } from 'payload'

// Third-party secrets (the Resend API key, the SMTP password, the Turnstile and reCAPTCHA secret
// keys) are entered in the admin, so they live in the database, encrypted at rest with
// AES-256-GCM keyed from PAYLOAD_SECRET: a database dump alone doesn't reveal them. Changing
// PAYLOAD_SECRET makes stored values unreadable; re-enter them.

const PREFIX = 'enc:v1:'

const key = () => {
  const secret = process.env.PAYLOAD_SECRET
  if (!secret) throw new Error('PAYLOAD_SECRET is required to encrypt secrets')
  return crypto.createHash('sha256').update(`site-secrets:${secret}`).digest()
}

export const isEncrypted = (value: string) => value.startsWith(PREFIX)

export const encryptSecret = (plain: string): string => {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv)
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64')
}

/** The plain value, or null if it can't be decrypted (e.g. PAYLOAD_SECRET changed). */
export const decryptSecret = (stored: string): string | null => {
  if (!isEncrypted(stored)) return stored
  try {
    const raw = Buffer.from(stored.slice(PREFIX.length), 'base64')
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12))
    decipher.setAuthTag(raw.subarray(12, 28))
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')
  } catch {
    return null
  }
}

/** What the admin shows for a saved secret: dots plus its last four characters. */
const MASK = '••••••••'

/** Pass this context when reading a document on the server to get secrets in plain text. */
export const REVEAL_SECRETS = { revealSecrets: true } as const

/**
 * A write-only secret, e.g. an API secret key. Saved encrypted; every read returns it masked
 * ("••••••••abcd"), so it never reaches a browser, the API or the admin. Server code reads it with
 * `context: REVEAL_SECRETS`. Typing a new value replaces it, clearing the field removes it, and
 * saving the form with the mask untouched keeps the stored value.
 */
export const secretField = (field: {
  name: string
  label?: string
  required?: boolean
  admin?: {
    description?: string
    width?: string
    condition?: NonNullable<TextField['admin']>['condition']
  }
}): TextField => ({
  ...field,
  type: 'text',
  admin: {
    autoComplete: 'off',
    ...field.admin,
    description: [
      field.admin?.description,
      'Stored encrypted and shown masked. Type a new value to replace it, or clear the field to remove it.',
    ]
      .filter(Boolean)
      .join(' '),
  },
  hooks: {
    beforeChange: [
      ({ value, previousValue, siblingDocWithLocales }) => {
        if (typeof value !== 'string' || !value.trim()) return null
        if (value.startsWith(MASK)) {
          // The mask sent back unchanged: keep what is stored. (previousValue has been through
          // afterRead, so it is masked too; the stored, encrypted value is in
          // siblingDocWithLocales.)
          const stored = siblingDocWithLocales?.[field.name] ?? previousValue
          return typeof stored === 'string' && isEncrypted(stored) ? stored : null
        }
        return isEncrypted(value) ? value : encryptSecret(value.trim())
      },
    ],
    afterRead: [
      ({ value, context }) => {
        if (typeof value !== 'string' || !value) return value
        const plain = decryptSecret(value)
        if (context?.revealSecrets) return plain
        return plain ? `${MASK}${plain.slice(-4)}` : `${MASK} (can’t be read: re-enter it)`
      },
    ],
  },
})
