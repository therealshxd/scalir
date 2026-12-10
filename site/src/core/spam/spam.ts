import { headers } from 'next/headers'

import { verifyCaptcha } from './captcha'
import { CAPTCHA_ACTIONS, CAPTCHA_FIELD } from './captchaField'
import { HONEYPOT } from './honeypotField'
import { createRateLimit } from './rateLimit'

export { HONEYPOT }

export type SpamCheck = 'ok' | 'bot' | 'tooMany' | 'spam'

// Five sends per form type per address in ten minutes is plenty for a person
const limits = {
  form: createRateLimit({ limit: 5, windowMs: 10 * 60_000 }),
  signUp: createRateLimit({ limit: 5, windowMs: 10 * 60_000 }),
  unsubscribe: createRateLimit({ limit: 20, windowMs: 10 * 60_000 }),
  // Address suggestions as someone types (a lookup every pause), each one billed by Google
  addressLookup: createRateLimit({ limit: 60, windowMs: 10 * 60_000 }),
}

/** The visitor's IP: Dokploy's proxy (Traefik) puts it first in X-Forwarded-For. */
export async function clientIp() {
  const list = await headers()
  return list.get('x-forwarded-for')?.split(',')[0]?.trim() || list.get('x-real-ip') || 'unknown'
}

export async function allowRequest(kind: keyof typeof limits) {
  return limits[kind](await clientIp())
}

/**
 * Every public form's spam checks, in order: the honeypot (a bot: pretend it worked), the rate
 * limit per IP, then Turnstile or reCAPTCHA (Site settings → Spam protection).
 */
export async function checkSpam(formData: FormData, kind: 'form' | 'signUp'): Promise<SpamCheck> {
  if (String(formData.get(HONEYPOT) ?? '')) return 'bot'
  if (!(await allowRequest(kind))) return 'tooMany'
  const result = await verifyCaptcha(
    formData.get(CAPTCHA_FIELD),
    CAPTCHA_ACTIONS[kind],
    await clientIp(),
  )
  if (!result.ok) console.info(`Spam check refused a ${kind}: ${result.reason}`)
  return result.ok ? 'ok' : 'spam'
}
