// The visitor's cookie answer is kept in their browser (localStorage) and mirrored in this
// first-party cookie, which only records the answer (strictly necessary, so it needs no consent of
// its own). The server reads it (./storedConsent.ts) so it can send the cookie banner with the
// page when there is no answer yet: drawn only once the scripts had run, the banner was a phone's
// largest paint on short pages, late (shad.digital, 26 November 2026).
export const CONSENT_COOKIE = 'cookie-consent'

/** How long an answer is kept before the visitor is asked again: about six months */
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 182
