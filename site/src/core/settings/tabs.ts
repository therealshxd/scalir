import type { Field, Tab } from 'payload'

import { site } from '@/site.config'

import { fullAdminOnlyField } from '../access'
import { card, toggleField } from '../fields/card'
import { careersTab } from '../careers/settings'
import { galleriesTab } from '../galleries/settings'
import { mapsSettingsFields } from '../maps/settings'
import { reviewsSettingsFields } from '../reviews/settings'
import { tiktokSettingsFields } from '../tiktok/settings'
import { hasModule, moduleDefaults, moduleInfo, siteModules } from '../modules'
import { socialOptions } from '../platforms'
import { secretField } from '../secrets'
import { addressMode } from '../seo/address'
import { verificationCode } from '../seo/verificationCode'
import { listWords, type ModuleName } from '../site'
import { siteSecurity } from '@/security.config'

import { UMAMI_ORIGINS } from '../security'
import { pattern, toDialNumber, UUID, wording } from './fields'

// The Site settings tabs every Shad Digital site has. Each site's own Site settings global
// (src/SiteSettings/config.ts) lists its tabs: `companyTab()` first, its own tabs, then
// `...coreTabs()`. Field names here are what the core reads, so keep them as they are.

const events = Object.values(site.analytics.events)
const eventList = listWords(events.map((e) => e.plural))
const eventOptions = Object.entries(site.analytics.events).map(([value, e]) => ({
  label: e.label,
  value,
}))

/**
 * Company: the name, contact cards (each department's phone and email, typed once and used
 * everywhere), social profiles and address. `contactFields` adds fields to each card (e.g. an
 * icon), `fields` adds the site's own fields at the end.
 */
export const companyTab = ({
  contactFields = [],
  fields = [],
}: { contactFields?: Field[]; fields?: Field[] } = {}): Tab => ({
  label: 'Company',
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'companyName',
          type: 'text',
          admin: { width: '50%' },
          defaultValue: site.name,
          label: 'Name',
          required: true,
        },
        {
          name: 'legalName',
          type: 'text',
          admin: { width: '50%' },
          defaultValue: site.legalName,
          label: 'Legal name',
        },
      ],
    },
    // A limited company's website must show its registered name, number, where it's registered and
    // its registered office (UK law): entered here once, for each site's company details section
    {
      type: 'row',
      fields: [
        {
          name: 'companyNumber',
          type: 'text',
          admin: {
            description: 'Limited companies only, as on Companies House.',
            width: '50%',
          },
          label: 'Company number',
        },
        {
          name: 'registeredIn',
          type: 'select',
          admin: { width: '50%' },
          label: 'Registered in',
          options: ['England and Wales', 'Scotland', 'Northern Ireland'].map((place) => ({
            label: place,
            value: place,
          })),
        },
      ],
    },
    {
      name: 'registeredOffice',
      type: 'textarea',
      admin: {
        description:
          'Limited companies only. Shown with the company details, never as the business’s address (that is Address, below). Line breaks are kept.',
        rows: 2,
      },
      label: 'Registered office',
    },
    {
      name: 'contacts',
      type: 'array',
      admin: {
        components: { RowLabel: '@/core/admin/ContactRowLabel#ContactRowLabel' },
        description:
          'One card per department (e.g. General, Bookings, Press). A blank phone or email simply doesn’t show. The first card with an email is the main email; the first with a phone number is the main number. Drag to reorder.',
        initCollapsed: true,
      },
      fields: [
        {
          name: 'label',
          type: 'text',
          admin: { placeholder: 'e.g. Bookings' },
          required: true,
        },
        {
          type: 'row',
          fields: [
            {
              name: 'phoneDisplay',
              type: 'text',
              admin: { description: 'As shown, e.g. 07407 847917.', width: '50%' },
              label: 'Phone number',
            },
            {
              name: 'phoneDial',
              type: 'text',
              admin: {
                description:
                  'What phones dial when tapped, e.g. +447407847917. Leave blank to fill it in from the number.',
                width: '50%',
              },
              hooks: {
                // Filled in from the phone number when left blank
                beforeValidate: [
                  ({ siblingData, value }) =>
                    !value && siblingData?.phoneDisplay
                      ? toDialNumber(siblingData.phoneDisplay)
                      : value?.replace(/\s+/g, '') || value,
                ],
              },
              label: 'Dial-out number',
              validate: (value: string | null | undefined) =>
                !value ||
                /^\+[1-9]\d{6,14}$/.test(value) ||
                'International format with no spaces, e.g. +447407847917',
            },
          ],
        },
        { name: 'email', type: 'email' },
        {
          name: 'description',
          type: 'textarea',
          admin: {
            description: 'Optional. Shown with the card where the design has room.',
            rows: 2,
          },
        },
        ...contactFields,
      ],
      label: 'Contact cards',
      labels: { plural: 'Contact cards', singular: 'Contact card' },
    },
    {
      name: 'socials',
      type: 'array',
      admin: {
        components: { RowLabel: '@/core/admin/SocialRowLabel#SocialRowLabel' },
        description:
          'Buttons in the footer, links under every email, and told to Google, in this order. Add one for each social, pick it and paste the profile link.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'platform',
              type: 'select',
              admin: { width: '40%' },
              options: socialOptions,
              required: true,
            },
            {
              name: 'url',
              type: 'text',
              admin: { width: '60%' },
              label: 'Profile link',
              required: true,
            },
          ],
        },
        {
          name: 'label',
          type: 'text',
          admin: {
            description:
              'Leave blank for the icon on its own, or type text to show it beside the icon (such as "Follow us").',
          },
          label: 'Button text',
        },
      ],
      label: 'Social profiles',
      labels: { plural: 'Socials', singular: 'Social' },
    },
    {
      name: 'address',
      type: 'textarea',
      admin: { description: 'Line breaks are kept.', rows: 3 },
    },
    // Read by madeByCredit (src/core/credit.tsx); off until shad.digital has a website
    card({
      name: 'credit',
      label: 'Made by credit',
      description:
        'A small link to the agency that built the site, on the right of the footer’s copyright line.',
      toggle: { label: 'Show in the footer', defaultValue: false },
      fields: [
        {
          type: 'row',
          fields: [
            {
              ...wording('text', 'Made by shad.digital'),
              admin: { width: '50%' },
              label: 'Wording',
            },
            {
              ...wording('url', 'https://shad.digital'),
              admin: { width: '50%' },
              label: 'Link',
              validate: pattern(/^https:\/\/\S+$/, 'A full link starting with https://'),
            },
          ],
        },
      ],
    }),
    ...fields,
  ],
})

const keyHelp =
  'Leave both keys empty to use the ones set on the server, if any. Forms are protected by a hidden honeypot field and a rate limit either way.'

const mailingListTab: Tab = {
  label: 'Mailing list',
  fields: [
    {
      name: 'mailingList',
      type: 'group',
      admin: {
        description: 'Wording shared by every mailing list sign-up form.',
        hideGutter: true,
      },
      fields: [
        {
          name: 'consentLabel',
          type: 'textarea',
          defaultValue: `I'd like to get emails from ${site.name}. I can unsubscribe at any time.`,
          required: true,
        },
        wording('successMessage', "You're on the list. Thanks for signing up."),
        wording('alreadySubscribedMessage', "You're already on the list."),
        wording('errorMessage', 'Something went wrong there. Please try again.'),
      ],
    },
    {
      name: 'welcomeEmail',
      type: 'group',
      admin: {
        description:
          'Sent to each new sign-up, with a link to unsubscribe. It goes to whatever address is typed in, so it never repeats what they entered.',
      },
      fields: [
        wording('subject', site.email.samples.welcome.subject),
        {
          name: 'text',
          type: 'textarea',
          defaultValue: site.email.samples.welcome.text,
          required: true,
        },
        wording('unsubscribeLink', 'Unsubscribe'),
      ],
    },
    {
      name: 'unsubscribePage',
      type: 'group',
      admin: {
        description: 'The page the unsubscribe link in every email opens. No login needed.',
      },
      fields: [
        wording('heading', 'Unsubscribe'),
        wording(
          'text',
          `Stop emails from ${site.name} to {email}?`,
          '{email} becomes their address.',
        ),
        wording('button', 'Unsubscribe'),
        wording('doneMessage', "You've been unsubscribed. Sorry to see you go."),
        wording(
          'invalidMessage',
          "This unsubscribe link doesn't work. Email us and we'll take you off the list.",
        ),
      ],
    },
  ],
}

const formsTab: Tab = {
  label: 'Forms',
  description:
    'Messages on every form: the mailing list sign-ups and the forms from Forms. Each form sets its own button, confirmation and emails.',
  fields: [
    {
      name: 'formWording',
      type: 'group',
      admin: { hideGutter: true },
      label: false,
      fields: [
        wording('required', 'Please fill this in'),
        wording('email', 'Please enter a valid email address'),
        wording('url', 'Please enter a full link, starting with https://'),
        wording('phone', 'Please enter a valid phone number'),
        wording('postcode', 'Please enter a valid postcode'),
        wording('address', 'Please enter the house number and street'),
        wording('town', 'Please enter the town or city'),
        wording('noLinks', 'Please leave links out of this field'),
        wording('consent', 'Please tick the box so we can email you'),
        wording('select', 'Select', 'The first line of a drop-down list.'),
        wording('spam', "We couldn't verify you're human. Please try again."),
        wording('tooMany', 'Too many tries. Please wait a few minutes and try again.'),
        wording(
          'general',
          'Something went wrong. Please try again, or email us at {email}.',
          '{email} becomes the main email from Company. With no email, the part from the comma is left off.',
        ),
      ],
    },
  ],
}

const spamTab: Tab = {
  label: 'Spam protection',
  description:
    'Checks every form and sign-up invisibly before it is saved. Turnstile (Cloudflare) sets no cookies; reCAPTCHA (Google) can set its own, which matters for a site with no cookie banner.',
  fields: [
    {
      name: 'spamProtection',
      type: 'group',
      label: false,
      fields: [
        {
          name: 'provider',
          type: 'radio',
          admin: { layout: 'horizontal' },
          defaultValue: 'turnstile',
          label: 'Check with',
          options: [
            { label: 'Cloudflare Turnstile', value: 'turnstile' },
            { label: 'Google reCAPTCHA v3', value: 'recaptcha' },
            { label: 'Off', value: 'off' },
          ],
          required: true,
        },
        {
          name: 'turnstile',
          type: 'group',
          admin: {
            condition: (_, siblingData) => siblingData?.provider === 'turnstile',
            description: `Create a widget at dash.cloudflare.com → Turnstile ("Managed"), add the site's domain and ${site.stagingDomain}, then paste both keys. ${keyHelp}`,
          },
          label: 'Turnstile',
          fields: [
            {
              name: 'siteKey',
              type: 'text',
              admin: { description: 'The public key. It appears in the page source.' },
              label: 'Site key',
            },
            secretField({ name: 'secretKey', label: 'Secret key' }),
          ],
        },
        {
          name: 'recaptcha',
          type: 'group',
          admin: {
            condition: (_, siblingData) => siblingData?.provider === 'recaptcha',
            description: `Create a v3 key at google.com/recaptcha/admin, add the site's domain and ${site.stagingDomain}, then paste both keys. Forms then show Google's required notice. ${keyHelp}`,
          },
          label: 'reCAPTCHA',
          fields: [
            {
              name: 'siteKey',
              type: 'text',
              admin: { description: 'The public key. It appears in the page source.' },
              label: 'Site key',
            },
            secretField({ name: 'secretKey', label: 'Secret key' }),
            {
              name: 'minScore',
              type: 'number',
              admin: {
                description:
                  'Google scores each visit from 0 (likely a bot) to 1 (likely a person). 0.5 is Google’s suggested starting point; lower it if real people are being turned away.',
                step: 0.1,
              },
              defaultValue: 0.5,
              label: 'Lowest score accepted',
              max: 0.9,
              min: 0.1,
            },
          ],
        },
      ],
    },
  ],
}

/** A function, so each card gets its own copy (Payload changes field objects as it reads them). */
const verificationField = (): Field => ({
  name: 'verification',
  type: 'text',
  admin: { description: 'Paste the whole meta tag, or just its content="…" code.' },
  hooks: { beforeChange: [({ value }) => verificationCode(value)] },
  label: 'Verification code',
})

/** Towns, counties or regions the business covers (structured data's areaServed) */
const areasServedField: Field = {
  name: 'areasServed',
  type: 'array',
  admin: { description: 'Towns, counties or regions the business covers.' },
  fields: [{ name: 'area', type: 'text', required: true }],
  label: 'Areas covered',
}

const seoTab: Tab = {
  name: 'seo',
  label: 'SEO',
  description:
    'How the site shows up in search. Each page and item with its own page also has an SEO tab.',
  fields: [
    card({
      name: 'search',
      label: 'Search engines',
      fields: [
        toggleField('hideSite', 'Hide the whole site from search engines', {
          defaultValue: true,
          description:
            'On until launch: every page says noindex and robots.txt turns crawlers away. Switch it off when the site goes live.',
        }),
        {
          name: 'searchStatus',
          type: 'ui',
          admin: { components: { Field: '@/core/admin/SearchStatus#SearchStatus' } },
        },
      ],
    }),
    card({
      name: 'sitemap',
      label: 'Sitemap',
      description:
        'Every page that isn’t hidden, kept up to date automatically. Give this link to Google Search Console and Bing Webmaster Tools.',
      fields: [
        {
          name: 'sitemapLink',
          type: 'ui',
          admin: { components: { Field: '@/core/admin/SitemapLink#SitemapLink' } },
        },
      ],
    }),
    card({
      name: 'defaults',
      label: 'Defaults',
      description: 'Used wherever a page has nothing of its own.',
      fields: [
        {
          name: 'titleSuffix',
          type: 'text',
          admin: { description: 'Added after every page title in search results and tabs.' },
          defaultValue: ` | ${site.name}`,
          label: 'Title suffix',
        },
        {
          name: 'description',
          type: 'textarea',
          admin: { description: 'For search results and shares when a page has no description.' },
          defaultValue: site.description,
          required: true,
        },
        {
          name: 'shareImage',
          type: 'upload',
          admin: {
            description: site.shareImage
              ? 'Shown when a link is shared and the page has no image of its own. 1200×630 works best. Leave empty to use the site’s own.'
              : 'Shown when a link is shared and the page has no image of its own. 1200×630 works best.',
          },
          filterOptions: { mimeType: { contains: 'image/' } },
          label: 'Share image',
          relationTo: 'media',
        },
      ],
    }),
    card({
      name: 'google',
      label: 'Google Search Console',
      description:
        'Proves to Google that you own the site, so you can see searches and submit the sitemap. In Search Console add the site as a URL prefix and choose "HTML tag".',
      toggle: { label: 'Connected' },
      fields: [verificationField()],
    }),
    card({
      name: 'bing',
      label: 'Bing Webmaster Tools',
      description:
        'The same for Bing (which also feeds DuckDuckGo and Yahoo). In Bing Webmaster Tools choose "HTML Meta Tag", or import the site from Google Search Console instead.',
      toggle: { label: 'Connected' },
      fields: [verificationField()],
    }),
    card({
      name: 'organisation',
      label: 'Business details for Google',
      description:
        'Tells Google and AI assistants who runs the site (structured data), with the name, contact cards and social profiles from Company.',
      toggle: { label: 'Tell Google', defaultValue: true },
      fields: [
        {
          name: 'logo',
          type: 'upload',
          admin: { description: 'Square works best. Leave empty to use the site icon.' },
          filterOptions: { mimeType: { contains: 'image/' } },
          relationTo: 'media',
        },
        ...(addressMode() === 'area'
          ? ([
              {
                name: 'locality',
                type: 'text',
                admin: {
                  description:
                    'Where the business is based, without a street address, e.g. "Surrey". Shown to Google as its region.',
                },
                defaultValue: site.locality,
                label: 'County or region',
              },
              areasServedField,
              // Kept, hidden and never published, so a site that had a street address loses
              // nothing by switching to 'area'
              { name: 'streetAddress', type: 'text', admin: { hidden: true } },
              { name: 'postcode', type: 'text', admin: { hidden: true } },
            ] satisfies Field[])
          : addressMode()
            ? ([
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'streetAddress',
                      type: 'text',
                      admin: { width: '50%' },
                      label: 'Street address',
                    },
                    {
                      name: 'locality',
                      type: 'text',
                      admin: { width: '25%' },
                      defaultValue: site.locality,
                      label: 'Town or city',
                    },
                    { name: 'postcode', type: 'text', admin: { width: '25%' } },
                  ],
                },
                areasServedField,
              ] satisfies Field[])
            : []),
      ],
    }),
  ],
}

// The Umami servers the site's security headers let scripts load from (src/core/security.ts and
// the site's src/security.config.ts), as origins
const umamiOrigins = [...UMAMI_ORIGINS, ...(siteSecurity.umami ?? [])].map((o) => new URL(o).origin)

/** A Umami script address on a server the security headers allow, or none. */
const umamiScript = (value: unknown) => {
  if (!value) return true
  let url: URL | null = null
  try {
    url = new URL(String(value).trim())
  } catch {
    url = null
  }
  if (url?.protocol !== 'https:') return 'A full link starting with https://'
  return (
    umamiOrigins.includes(url.origin) ||
    `Browsers would block a script from ${url.host}: the site's security settings allow ${listWords(umamiOrigins.map((o) => new URL(o).host))}. Ask Shad Digital to add another server.`
  )
}

const analyticsTab: Tab = {
  name: 'analytics',
  label: 'Analytics',
  description: `Visitor stats and ad tracking. Umami needs no consent. Google Analytics, Google Ads, Meta and TikTok only load after a visitor accepts cookies (Cookie consent tab). ${eventList.charAt(0).toUpperCase()}${eventList.slice(1)} are sent to each one that is on.`,
  fields: [
    card({
      name: 'staging',
      label: 'Staging',
      description:
        'On the staging site (NOINDEX=true) nothing loads unless this is on, so test visits never mix with real ones. The live site ignores it.',
      fields: [toggleField('runOnStaging', 'Run analytics on staging too')],
    }),
    card({
      name: 'umami',
      label: 'Umami',
      description: 'Cookieless visitor stats. No cookie banner needed.',
      toggle: { label: 'Connected' },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'websiteId',
              type: 'text',
              admin: { placeholder: '00000000-0000-0000-0000-000000000000', width: '50%' },
              label: 'Website ID',
              validate: pattern(UUID, 'The website ID from Umami, e.g. 4f6c…-…'),
            },
            {
              name: 'scriptUrl',
              type: 'text',
              admin: {
                description:
                  'The Umami server’s script.js, e.g. https://umami.example.com/script.js.',
                placeholder: 'https://…/script.js',
                width: '50%',
              },
              label: 'Script URL',
              validate: umamiScript,
            },
          ],
        },
      ],
    }),
    card({
      name: 'ga4',
      label: 'Google Analytics 4',
      description:
        'Visitor stats from Google, also used by Google Ads. Loads only after a visitor accepts statistics cookies, with Google’s Consent Mode.',
      toggle: { label: 'Connected' },
      fields: [
        {
          name: 'measurementId',
          type: 'text',
          admin: { placeholder: 'G-XXXXXXXXXX' },
          label: 'Measurement ID',
          validate: pattern(/^G-[A-Z0-9]{4,20}$/, 'Starts with G-, e.g. G-AB12CD34EF'),
        },
      ],
    }),
    card({
      name: 'googleAds',
      label: 'Google Ads',
      description: `Counts ${eventList} as conversions for Google Ads campaigns. Loads only after a visitor accepts marketing cookies.`,
      toggle: { label: 'Connected' },
      fields: [
        {
          name: 'conversionId',
          type: 'text',
          admin: { placeholder: 'AW-123456789' },
          label: 'Conversion ID',
          validate: pattern(/^AW-\d{6,15}$/, 'Starts with AW-, e.g. AW-123456789'),
        },
        {
          name: 'conversions',
          type: 'array',
          admin: {
            description:
              'Optional: the conversion label Google Ads gives each action you want counted.',
            initCollapsed: false,
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'event',
                  type: 'select',
                  admin: { width: '50%' },
                  label: 'Action',
                  options: eventOptions,
                  required: true,
                },
                {
                  name: 'label',
                  type: 'text',
                  admin: { width: '50%' },
                  label: 'Conversion label',
                  required: true,
                },
              ],
            },
          ],
          labels: { plural: 'Conversions', singular: 'Conversion' },
        },
      ],
    }),
    card({
      name: 'gtm',
      label: 'Google Tag Manager',
      description: `Loads your Tag Manager container once a visitor accepts cookies, with Google's Consent Mode set from their choice, and sends it the site's events (${eventList}) as dataLayer events. A Google Analytics or Google Ads tag set up above as well as in the container counts twice: use one or the other. Tags that load from services the site doesn't already use may be blocked by its security policy until we allow them.`,
      toggle: { label: 'Connected' },
      fields: [
        {
          name: 'containerId',
          type: 'text',
          admin: { placeholder: 'GTM-ABC1234' },
          label: 'Container ID',
          validate: pattern(
            /^GTM-[A-Z0-9]{4,12}$/i,
            'The container ID from Tag Manager, such as GTM-ABC1234',
          ),
        },
      ],
    }),
    card({
      name: 'metaPixel',
      label: 'Meta Pixel (Facebook and Instagram)',
      description: `Measures Facebook and Instagram ads (${eventList}). Loads only after a visitor accepts marketing cookies.`,
      toggle: { label: 'Connected' },
      fields: [
        {
          name: 'pixelId',
          type: 'text',
          admin: { placeholder: '123456789012345' },
          label: 'Pixel ID',
          validate: pattern(/^\d{10,20}$/, 'The Pixel ID is a long number from Events Manager'),
        },
      ],
    }),
    card({
      name: 'tiktok',
      label: 'TikTok Pixel',
      description: `Measures TikTok ads (${eventList}). Loads only after a visitor accepts marketing cookies.`,
      toggle: { label: 'Connected' },
      fields: [
        {
          name: 'pixelId',
          type: 'text',
          admin: { placeholder: 'C1A2B3C4D5E6F7G8H9I0' },
          label: 'Pixel ID',
          validate: pattern(
            /^[A-Z0-9]{10,30}$/,
            'The Pixel ID from TikTok Events Manager, letters and numbers',
          ),
        },
        {
          name: 'matchContacts',
          type: 'checkbox',
          admin: {
            description:
              'When someone who accepted marketing cookies sends a form, their email address and phone number are hashed in their browser and sent to TikTok, so it can match the enquiry to their TikTok account. Say so in the privacy policy and the cookie banner first. Switching it on or off asks every visitor about cookies again.',
          },
          label: 'Match enquiries to TikTok accounts',
        },
      ],
    }),
  ],
}

/** Two short fields side by side: a cookie type's name and what it's for. */
const category = (name: string, label: string, text: string): Field => ({
  type: 'row',
  fields: [
    {
      name: `${name}Label`,
      type: 'text',
      admin: { width: '30%' },
      defaultValue: label,
      label,
      required: true,
    },
    {
      name: `${name}Text`,
      type: 'text',
      admin: { width: '70%' },
      defaultValue: text,
      label: 'Explanation',
      required: true,
    },
  ],
})

const buttonLabel = (name: string, label: string, defaultValue: string, width = '25%'): Field => ({
  name,
  type: 'text',
  admin: { width },
  defaultValue,
  label,
  required: true,
})

const cookieConsentTab: Tab = {
  name: 'cookieConsent',
  label: 'Cookie consent',
  description:
    'The banner only appears while something that needs consent is on (Google Analytics, Google Ads, Meta or TikTok in the Analytics tab). Umami and the site itself need none. Changing which trackers are on asks everyone again.',
  fields: [
    card({
      name: 'banner',
      label: 'Cookie banner',
      description:
        'Switched off, the trackers that need consent never load, so the site stays cookie-free.',
      toggle: { label: 'Ask for consent', defaultValue: true },
      fields: [
        { name: 'heading', type: 'text', defaultValue: 'Cookies', required: true },
        {
          name: 'text',
          type: 'textarea',
          defaultValue:
            'We’d like to use cookies to see how the site is used and to measure our ads. They’re only set if you say yes.',
          required: true,
        },
        {
          type: 'row',
          fields: [
            buttonLabel('acceptLabel', 'Accept button', 'Accept all'),
            buttonLabel('rejectLabel', 'Reject button', 'Reject all'),
            buttonLabel('chooseLabel', 'Choose button', 'Choose'),
            buttonLabel('saveLabel', 'Save button', 'Save choices'),
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'settingsLabel',
              type: 'text',
              admin: {
                description: 'In the footer, to change cookie choices later.',
                width: '50%',
              },
              defaultValue: 'Cookie settings',
              label: 'Footer link',
              required: true,
            },
            buttonLabel('policyLabel', 'Policy link', 'Privacy policy'),
            {
              name: 'policyPage',
              type: 'relationship',
              admin: { description: 'Linked from the banner.', width: '25%' },
              label: 'Privacy policy page',
              relationTo: 'pages',
            },
          ],
        },
      ],
    }),
    card({
      name: 'categories',
      label: 'Cookie types',
      description: 'What the banner’s "Choose" panel lists.',
      fields: [
        category(
          'necessary',
          'Necessary',
          'Keep the site working and remember your cookie choices. Always on.',
        ),
        category(
          'statistics',
          'Statistics',
          'Show us which pages people look at (Google Analytics).',
        ),
        category(
          'marketing',
          'Marketing',
          'Let us measure our ads on Google, Facebook, Instagram and TikTok.',
        ),
      ],
    }),
  ],
}

/** Security: two-factor log-in for admins (src/core/two-factor). */
const securityTab: Tab = {
  label: 'Security',
  description: 'How admins log in to this admin.',
  fields: [
    {
      // Who must use it is the admins' business: kept out of a public Site settings global
      ...card({
        name: 'twoFactor',
        label: 'Two-factor log-in',
        description:
          'After their password, admins enter a code from an app on their phone or one emailed to them, so a stolen password alone can’t get in. Each admin sets it up from their account page (Users).',
        fields: [
          // Off to start with: while a site is being built, several people share its admin, and
          // two-factor ties an account to one phone. Switch it on when the site is handed over
          toggleField('required', 'Every admin must use it', {
            defaultValue: false,
            description:
              'Off: each admin chooses whether to set it up (the dashboard suggests it), and anyone who has keeps entering their code. On: admins without it set it up when they next log in; those already logged in carry on until then.',
          }),
          toggleField('app', 'Authenticator apps', {
            defaultValue: true,
            description:
              'Google Authenticator, Microsoft Authenticator, 1Password and the like: the safest way. With both ways off, apps stay on.',
          }),
          toggleField('email', 'Email codes', {
            defaultValue: true,
            description:
              'A code emailed at each log-in. Offered only while email sending works (Email → Sending). Switching a way off stops new set-ups; admins already using it keep it.',
          }),
        ],
      }),
      // Reading and changing them: an editor can't weaken the admins' second step
      access: { read: fullAdminOnlyField, update: fullAdminOnlyField },
    },
  ],
}

// A module's settings that sit in its Features card (one with more settings has its own tab)
const moduleCardFields: Partial<Record<ModuleName, Field[]>> = {
  maps: mapsSettingsFields,
  reviews: reviewsSettingsFields,
  tiktok: tiktokSettingsFields,
}

/**
 * Features: an on/off card for each optional module the site has (src/site.config.ts → modules),
 * on or off to start with as `moduleDefaults` says.
 */
const featuresTab = (): Tab => ({
  name: 'features',
  label: 'Features',
  description:
    'Switch parts of the site on and off. Switching one off hides it from visitors straight away; nothing is deleted.',
  fields: siteModules.map((name) =>
    card({
      name,
      label: moduleInfo[name].label,
      description: moduleInfo[name].description,
      toggle: {
        label: moduleInfo[name].toggle ?? 'Show on the site',
        defaultValue: moduleDefaults[name],
      },
      fields: moduleCardFields[name] ?? [],
    }),
  ),
})

/**
 * Features and each module's settings (when the site has modules), then Mailing list, Forms, Spam
 * protection, Security, SEO, Analytics and Cookie consent, in that order.
 */
export const coreTabs = (): Tab[] => [
  ...(siteModules.length ? [featuresTab()] : []),
  // Each module's own settings, with the module
  ...(hasModule('careers') ? [careersTab()] : []),
  ...(hasModule('galleries') ? [galleriesTab()] : []),
  mailingListTab,
  formsTab,
  spamTab,
  securityTab,
  seoTab,
  analyticsTab,
  cookieConsentTab,
]
