import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'

import type { SiteSetting } from '@/payload-types'
import { REVEAL_SECRETS } from '../secrets'

import type { CaptchaAction, CaptchaProvider, PublicCaptcha } from './captchaField'
import { getCachedGlobal } from '../cache'

// Spam protection on every public form: Cloudflare Turnstile or Google reCAPTCHA v3, chosen in
// Site settings → Spam protection (secret keys stored encrypted). The environment's keys
// (NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY, RECAPTCHA_SITE_KEY and
// RECAPTCHA_SECRET_KEY, RECAPTCHA_MIN_SCORE) are a fallback used only while the chosen check's
// fields are empty. With no keys, forms still work, protected by the honeypot and rate limit.

type Keys = { provider: CaptchaProvider; siteKey: string; secretKey: string; minScore: number }

const envKeys = (provider: CaptchaProvider) =>
  provider === 'turnstile'
    ? {
        siteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
        secretKey: process.env.TURNSTILE_SECRET_KEY,
      }
    : { siteKey: process.env.RECAPTCHA_SITE_KEY, secretKey: process.env.RECAPTCHA_SECRET_KEY }

/** The keys in use from the settings (secret masked or in plain text), or null when off. */
function chooseKeys(spam: SiteSetting['spamProtection'] | undefined): Keys | null {
  const provider = spam?.provider ?? 'turnstile'
  if (provider === 'off') return null
  const saved = spam?.[provider]
  const envScore = Number(process.env.RECAPTCHA_MIN_SCORE)
  const minScore =
    (provider === 'recaptcha' && spam?.recaptcha?.minScore) ||
    (envScore > 0 && envScore <= 1 ? envScore : 0.5)
  // Saved keys win; half a pair saved means the check is off rather than mixing sources
  const { siteKey, secretKey } = saved?.siteKey || saved?.secretKey ? saved : envKeys(provider)
  return siteKey && secretKey ? { minScore, provider, secretKey, siteKey: siteKey.trim() } : null
}

/** For the page: which check runs and its public key. Reads the cached settings (secrets masked). */
export async function getPublicCaptcha(): Promise<PublicCaptcha> {
  const settings = await getCachedGlobal('site-settings')()
  const keys = chooseKeys(settings.spamProtection)
  return keys && { provider: keys.provider, siteKey: keys.siteKey }
}

/** The keys with the secret in plain text, read once per request. */
const getCaptchaKeys = cache(async () => {
  const payload = await getPayload({ config: configPromise })
  const settings = await payload.findGlobal({
    slug: 'site-settings',
    context: REVEAL_SECRETS,
    depth: 0,
    select: { spamProtection: true },
  })
  return chooseKeys(settings.spamProtection)
})

export type CaptchaResult = { ok: true; skipped?: boolean } | { ok: false; reason: string }

const verifyUrl: Record<CaptchaProvider, string> = {
  recaptcha: 'https://www.google.com/recaptcha/api/siteverify',
  turnstile: 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
}

/**
 * Checks a token with Cloudflare or Google. Rejects a missing or invalid token, one made for
 * another action, and for reCAPTCHA a score under the lowest accepted score (default 0.5).
 */
export async function verifyCaptcha(
  token: unknown,
  action: CaptchaAction,
  ip?: string,
): Promise<CaptchaResult> {
  const keys = await getCaptchaKeys()
  if (!keys) return { ok: true, skipped: true }
  if (typeof token !== 'string' || !token || token.length > 4000) {
    return { ok: false, reason: 'missing-token' }
  }

  let result: { success?: boolean; score?: number; action?: string; 'error-codes'?: string[] }
  try {
    const res = await fetch(verifyUrl[keys.provider], {
      body: new URLSearchParams({
        response: token,
        secret: keys.secretKey,
        ...(ip && ip !== 'unknown' && { remoteip: ip }),
      }),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      method: 'POST',
      signal: AbortSignal.timeout(8000),
    })
    result = await res.json()
  } catch {
    return { ok: false, reason: 'verify-unavailable' }
  }

  if (!result.success) return { ok: false, reason: (result['error-codes'] || ['failed']).join(',') }
  if (result.action && result.action !== action) {
    return { ok: false, reason: `wrong-action:${result.action}` }
  }
  if (typeof result.score === 'number' && result.score < keys.minScore) {
    return { ok: false, reason: 'low-score' }
  }
  return { ok: true }
}
