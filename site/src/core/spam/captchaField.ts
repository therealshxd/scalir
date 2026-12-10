/** The form field that carries the Turnstile or reCAPTCHA token to the server. */
export const CAPTCHA_FIELD = 'captcha-token'

/** The action each token is made for; the server rejects a token made for another. */
export const CAPTCHA_ACTIONS = { form: 'form', signUp: 'signup' } as const
export type CaptchaAction = (typeof CAPTCHA_ACTIONS)[keyof typeof CAPTCHA_ACTIONS]

export type CaptchaProvider = 'turnstile' | 'recaptcha'
/** What the browser needs: which check, and its public site key. Null when the check is off. */
export type PublicCaptcha = { provider: CaptchaProvider; siteKey: string } | null
