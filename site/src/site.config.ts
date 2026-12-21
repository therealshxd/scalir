import { toolEvents } from '@/apps/events'
import { defineSite } from '@/core/site'

// The site's fixed details, read by the core (src/core/site.ts says what each one is for).
// Everything editors change lives in the admin; this holds the defaults.

export const site = defineSite({
  name: "Scalir",
  legalName: "Scalir",
  domain: "scalir.org",
  stagingDomain: "scalir-staging.shad.digital",
  description:
    'Free bulk image compressor — compress, resize and convert images online in your browser. JPG, PNG, WebP, AVIF, HEIC, GIF, TIFF, BMP. No uploads, no sign-up, completely private.',
  locale: 'en-GB',
  country: 'GB',
  countryName: 'United Kingdom',
  timeZone: 'Europe/London',

  // An organisation, not a local business
  schema: { type: 'Organization' },

  // Optional core modules (src/core/modules.ts); galleries is offered, add it here to use it.
  // Google Maps and newsletters stay off until they're switched on with their keys
  modules: [],
  // Duplicate: a draft copy after a popup for its name and slug (src/core/duplicate). Collections
  // with drafts only
  duplicate: ['pages'],
  // Uploads on the server's volumes; 's3' for a bucket (src/core/storage.ts)
  storage: 'disk',

  comingSoonPublicPaths: [],
  privacyPolicyPath: '/privacy-policy',

  email: {
    // The brand colours from src/styles/brand-tokens.css, in hex (email clients don't read OKLCH)
    palette: {
      background: { hex: '#0f1115', label: 'Ground' },
      secondary: { hex: '#1f2430', label: 'Raised' },
      border: { hex: '#2a2f3a', label: 'Line' },
      primary: { hex: '#22d3ee', label: 'Cyan' },
      foreground: { hex: '#e6e8ec', label: 'Text' },
      muted: { hex: '#9aa3b2', label: 'Muted' },
      white: { hex: '#ffffff', label: 'White' },
    },
    defaults: {
      background: 'background',
      panel: 'secondary',
      text: 'foreground',
      muted: 'muted',
      heading: 'white',
      accent: 'primary',
      button: 'primary',
      buttonText: 'background',
    },
    title: "Scalir",
    footerText: "© {year} Scalir. All rights reserved.",
    // Atkinson Hyperlegible Next isn't on email clients; these are the nearest they have
    fonts: {
      display: "'Helvetica Neue', Helvetica, Arial, sans-serif",
      body: "'Helvetica Neue', Helvetica, Arial, sans-serif",
      displayUppercase: false,
    },
    samples: {
      confirmation:
        'Thank you for getting in touch. We have received your enquiry and will reply as soon as possible.',
      welcome: {
        subject: "You're on the list",
        text: "Thanks for signing up. We'll email you when the new website is live.",
      },
      notification: {
        form: 'Enquiry form',
        rows: [
          ['Name', 'Sam Example'],
          ['Email', 'sam@example.com'],
          ['Phone', '020 7946 0000'],
          ['Service required', 'Service one'],
          ['More info', 'We need a quote for next month.\nOur offices are in the town centre.'],
        ],
      },
    },
  },

  analytics: {
    events: {
      form_submit: { label: 'Enquiry', plural: 'enquiries', meta: 'Lead', tiktok: 'SubmitForm' },
      // The image tool's own (src/apps/events.ts)
      ...toolEvents,
    },
  },

  // The mailing list is off: no sign-up form anywhere. One source stays because the core's code
  // reads the first (and the Subscribers collection stays, empty: payload.config.ts)
  mailingList: {
    sources: [{ label: 'Coming soon page', value: 'coming-soon' }],
  },
})
