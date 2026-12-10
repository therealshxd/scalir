/** Saving a sent newsletter needs this context: only sending and its numbers change one. */
export const NEWSLETTER_SYSTEM = 'newsletterSystem'

/** Changes that mustn't go back to Resend: Resend's own (the webhook), imports, sync records. */
export const SKIP_RESEND = 'skipResend'
