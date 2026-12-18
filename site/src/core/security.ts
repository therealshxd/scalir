// The security headers every page gets, from each site's next.config.ts (`securityHeaders`): the
// content security policy (every outside address a page may load from), HSTS and the rest. No
// imports at all: next.config.ts loads this before the app's path aliases exist. What a site adds
// lives in its src/security.config.ts (`SiteSecurity`), which next.config.ts and Site settings
// both read, so the two can't disagree.
//
// The policy lists what the core's own pieces use: Umami, Google Analytics and Google Ads, Meta
// and TikTok (only after consent), Turnstile or reCAPTCHA, YouTube (videos), TikTok's player (the
// tiktok module, loaded on play), Google Maps (the maps
// module) and, with `shop`, Stripe. A site adds its own (a music site's players) with `frames`,
// `scripts` and `connect`. A service on another address must be added, or browsers block it.
// 'unsafe-inline' is a known compromise: Next's hydration, the pixels' snippets and inline styles
// need it; a nonce-based policy is a later step.

/**
 * Where Umami's script may come from: Shad Digital's own Umami server. Site settings → Analytics
 * refuses another address (a site adds one in src/security.config.ts → `umami`).
 */
export const UMAMI_ORIGINS = ['https://analytics.scalir.org']

// Google's tags call their country domains (google.co.uk and so on) for some visitors
const google = [
  'https://*.google.com',
  'https://www.google.co.uk',
  'https://www.google.ie',
  'https://www.googletagmanager.com',
  'https://*.google-analytics.com',
  'https://*.analytics.google.com',
  'https://www.googleadservices.com',
  'https://*.doubleclick.net',
  'https://*.googlesyndication.com',
]
const recaptcha = ['https://www.google.com/recaptcha/', 'https://www.gstatic.com/recaptcha/']
const meta = ['https://connect.facebook.net', 'https://www.facebook.com']
const tiktok = ['https://analytics.tiktok.com', 'https://*.tiktok.com', 'https://*.tiktokw.us']
const turnstile = ['https://challenges.cloudflare.com']
const youtube = ['https://www.youtube-nocookie.com', 'https://www.youtube.com']
// TikTok's embed player (src/core/tiktok/links.ts → tiktokPlayerUrl), loaded only on play
const tiktokPlayer = ['https://www.tiktok.com']
const stripeScripts = ['https://js.stripe.com', 'https://*.js.stripe.com']

// Google's review panel (the reviews module's Places UI Kit, src/core/reviews/GooglePanel.tsx): the
// Maps JavaScript API, what it asks for, and its font
const placesPanel = {
  scripts: ['https://maps.googleapis.com'],
  connect: [
    'https://maps.googleapis.com',
    'https://places.googleapis.com',
    'https://fonts.googleapis.com',
    'https://fonts.gstatic.com',
  ],
  styles: ['https://fonts.googleapis.com'],
  fonts: ['https://fonts.gstatic.com'],
}

/** What a site adds to the core's policy (its src/security.config.ts). */
export type SiteSecurity = {
  /** Umami servers beyond Shad Digital's own, e.g. 'https://umami.example.com' */
  umami?: string[]
  /** Pages the site embeds in a frame, e.g. a music site's SoundCloud and Spotify players */
  frames?: string[]
  /** Scripts the site loads from elsewhere */
  scripts?: string[]
  /** Addresses the site's scripts call */
  connect?: string[]
  /** Stylesheets the site's embeds load from elsewhere, e.g. a reviews widget's */
  styles?: string[]
  /** Fonts those stylesheets load */
  fonts?: string[]
  /** Audio and video the site's embeds play from elsewhere */
  media?: string[]
  /** Stripe's checkout (the shop module): its scripts, frames and the browser's payment API */
  shop?: boolean
  /**
   * Google's review panel (the reviews module, as "Google's panel" or the cards' fallback): the Maps
   * JavaScript API's script, calls and font. A site with the reviews module sets it
   */
  googleReviews?: boolean
  /**
   * HSTS for the domain's subdomains too. Only once every subdomain (webmail, a control panel, an
   * old microsite) works over HTTPS: browsers then refuse them over HTTP for two years
   */
  hstsSubdomains?: boolean
}

export type SecurityOptions = SiteSecurity & {
  /** Next's development server needs eval */
  dev: boolean
}

const list = (...groups: (string[] | undefined)[]) => groups.flatMap((g) => g ?? []).join(' ')

/** The content security policy as a header value. */
export function contentSecurityPolicy({
  dev,
  umami = [],
  frames,
  scripts,
  connect,
  styles,
  fonts,
  media,
  shop = false,
  googleReviews = false,
}: SecurityOptions) {
  const umamiAll = [...UMAMI_ORIGINS, ...umami]
  const stripe = shop ? stripeScripts : []
  const panel = googleReviews ? placesPanel : { scripts: [], connect: [], styles: [], fonts: [] }
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''} ${list(umamiAll, turnstile, recaptcha, google, meta, tiktok, stripe, panel.scripts, scripts)}`,
    `style-src 'self' 'unsafe-inline' ${list(panel.styles, styles)}`.trim(),
    `font-src 'self' data: ${list(panel.fonts, fonts)}`.trim(),
    // Photos come from the site; pixels, maps and players add their own images from many addresses
    "img-src 'self' data: blob: https:",
    `media-src 'self' blob: ${list(media)}`.trim(),
    `connect-src 'self' ${list(umamiAll, turnstile, google, meta, tiktok, shop ? ['https://api.stripe.com', 'https://*.stripe.com'] : [], panel.connect, connect)}`,
    // Google Maps' embed is on www.google.com, with reCAPTCHA's frame
    `frame-src 'self' ${list(youtube, tiktokPlayer, turnstile, ['https://www.google.com', 'https://td.doubleclick.net', 'https://www.googletagmanager.com'], shop ? [...stripeScripts, 'https://hooks.stripe.com'] : [], frames)}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join('; ')
}

/**
 * Every security header, for next.config.ts: `{ source: '/:path*', headers: securityHeaders(…) }`.
 * HSTS is two years (browsers ignore it over plain HTTP, so it's safe locally), the subdomains
 * only when the site says so; not on the preload list, which is hard to undo.
 */
export const securityHeaders = (options: SecurityOptions) => [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy(options) },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  {
    key: 'Permissions-Policy',
    // Apple Pay and Google Pay in Stripe's form need the payment API
    value: `camera=(), microphone=(), geolocation=(), payment=(${options.shop ? 'self "https://js.stripe.com"' : ''}), usb=(), browsing-topics=()`,
  },
  {
    key: 'Strict-Transport-Security',
    value: `max-age=63072000${options.hstsSubdomains ? '; includeSubDomains' : ''}`,
  },
]
