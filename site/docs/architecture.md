# How the site is built

Read the part for what you're changing. Why things are done this way: `docs/LESSONS.md`. Shared
code in `src/core/` comes from shad-digital-boilerplates and is never edited here (`core/README.md`
there says what it holds and what a site must provide; `pnpm core:check` fails on an edited copy).

- **Pages** (`/`, `/[slug]`) and **Services** (`/services/[slug]`) share one
  hero field (`src/heros`) and one block library (`src/blocks/layoutBlocks.ts`,
  rendered by `RenderBlocks.tsx`). Every block has "Hide this section".
- **FAQs** are the core's (`src/core/faqs`, set up in `src/collections/FAQs.ts`):
  question, topic, answer, chosen in FAQ sections. Each question can be on one
  page only: the dropdown leaves out questions used on another page or service
  (published or draft), saving a duplicate is refused, and the FAQs list shows
  "Shown on". The topic is a dropdown of FAQ topics: "Homepage", one per
  service (created, renamed and removed with the service by hooks in
  `src/collections/FAQs.ts`) and custom ones added with its + button. Each page
  and service gets one FAQPage from its FAQ sections (`FAQPageJsonLd` in the
  routes); the section draws with the design's header and the core's `FAQList`.
- **Collections:** Pages, Services, Posts (`/posts`), Case studies, Standards &
  accreditations (`kind` field), Team members, Testimonials, Media,
  Categories, Jobs, Applications and CVs, FAQs and FAQ topics, Subscribers,
  plus the form builder's Forms and Form submissions. Content collections use
  drafts: unpublishing hides an item, a section with nothing published
  disappears, and links to an unpublished page are hidden.
- **Globals:** Site settings (company and contact cards, content switches,
  careers, then the core's tabs: mailing list, forms, spam protection, SEO,
  analytics, cookie consent; admin-only over the API), Email (design and
  sending), Coming soon (the launch switch and the holding page's wording),
  Header, Footer.
- **Contact cards** (Site settings → Company) hold every department's phone
  and email; footer, contact page, contact hero, the coming soon page,
  llms.txt and structured data read them (`src/core/contacts.ts`). Never type
  a number into content: links have a "Phone number" type (`{number}` in the
  label), and form emails accept `[phone]`, `[phone: Sales]`, `[email: Sales]`.
- **Coming soon:** the coming soon and unsubscribe pages are their own route
  group (`src/app/(coming-soon)`) with their own root layout and CSS: no
  header, footer or admin bar. The wording is the **Coming soon** global, with
  defaults, so a fresh install works; the phone and email are the main contact
  card's. Its first field is the core's launch switch
  (`src/core/coming-soon/`): on unless switched off, and `COMING_SOON=true`
  forces it on. The proxy reads it from the site's own API; logged-in editors
  see the real site (login checked with `/api/users/me`); the privacy policy
  opens over the page as a popup (`ComingSoonPolicy` around the page, the
  footer's `PrivacyLink`, and `/privacy-policy` itself). An optional sign-up
  form (Coming soon → Sign-up form) saves to Subscribers. The seed switches it
  off (a seeded site is staging).
- **Careers** is the core's careers module (`src/core/careers`, listed in
  `site.config.ts → modules`; core/README.md → Optional modules): Jobs at
  `/careers/[slug]` (open = published + Open + before the closing date), the
  Open roles and Application form sections (drawn with the design's section
  header, `src/blocks/careers.tsx`), `/next/apply` storing applications and
  private CVs (editors only), emails in the email design to Site settings →
  Careers (or Email → Sending), nightly deletion after the retention period,
  CSV export at `/next/applications-export`. Its pages draw with
  `src/core.ui.ts`, `src/components/PageHeader.tsx` and the `job-*` rules in
  `src/styles/components.css`. Switched off in Site settings → Features, job
  pages and sections are hidden and applications refused.
- **Galleries** (the core's galleries module) are offered: not in the database
  until `modules` lists them; then the seed makes the Gallery page and an
  example gallery. **Video:** the Video section (`src/blocks/Video`,
  the core's player: YouTube only on press, uploads never autoplay), and a
  Media block holding a video uses the same player.
- **Storage:** uploads on the app's volumes (`public/media`, `private/cvs`), or
  in an S3-compatible bucket with `storage: 's3'` (core/README.md → Storage).
- **Performance:** keep the fixes in LESSONS.md (client-hint headers limited
  to `/admin`, admin bar only for editors, hero `preload` + `fetchPriority`,
  AVIF, no heavy menu libraries).
- **Seed:** `src/endpoints/seed` (one transaction; never clears testimonials,
  form submissions, applications, CVs, subscribers, redirects or users; jobs
  published only where `NOINDEX=true`). On a server `ALLOW_SEED=true` seeds on
  boot when the site has no pages (`src/instrumentation.ts`), and the admin
  dashboard's button appears; remove it afterwards.

## SEO
- Site settings has SEO, Analytics and Cookie consent tabs; each platform is a card (`card()` in
  `src/core/fields/card.ts`) with an on/off switch that hides its fields. "Hide the whole site"
  (SEO → Search engines) keeps search engines out until launch
- robots.txt, sitemap.xml and llms.txt are live routes (`src/app/robots.ts`, `src/app/sitemap.ts`,
  `src/app/llms.txt`), never built. Collections with pages are listed in `src/core.content.ts`
  (services first), with the blog index in `extraSitemapPaths` and the FAQs in llms.txt
- Anything with a public page gets `seoTab` (`src/core/fields/seo.ts`), metadata from `buildMeta`
  (`src/core/seo/meta.ts`) and an entry in `src/core.content.ts` (sitemap, llms.txt, redirects)
- Structured data: the core's LocalBusiness and WebSite on every page (`organisationSchema`), with
  the home page description, the footer strapline, the services as an offer catalogue and the team
  (`businessExtras` in `src/utilities/structuredData.ts`); the address and areas covered come from
  SEO → Business details for Google. Service pages add Service, posts BlogPosting, open jobs
  JobPosting (`src/utilities/jobPostingJsonLd.ts`), and each has breadcrumbs
- Every page that can 404 calls `PayloadRedirects` (`src/core/redirects.tsx`) first, so an old
  address still lands right

## Analytics
- Add `data-track="event_name"` (plus `data-track-*` details) to a link, or call `track()`
  (`src/core/analytics/track.ts`); every tool that is on and consented receives it. The events are
  listed in `src/site.config.ts` (enquiries, job applications, sign-ups, phone number taps)
- Taps on phone numbers count by themselves: any `tel:` link sends `phone_click`, with no markup,
  while that event is listed in `src/site.config.ts`

## Forms and spam
- Enquiry forms are form builder forms drawn by the core's `FormRenderer` (the hero's quote panel
  and the Enquiry form section), in the design through `src/core.ui.ts` and the `form-*` classes in
  `src/styles/components.css`. A text field named `phone`, `tel`, `telephone` or `mobile` (or
  `phoneNumber`) is checked as a phone number, one named like `name` refuses web addresses, and a
  field's placeholder shows in the empty field
- Public forms never post to the Payload API (creating form submissions and subscribers through it
  is closed). Enquiries and sign-ups send through server actions (`src/core/forms/actions.ts`,
  `src/core/mailing-list/actions.ts`); job applications through `/next/apply`. All run the
  honeypot, rate limit and Turnstile or reCAPTCHA checks in `src/core/spam`; `useCaptcha` adds the
  token. A new public form goes the same way
- Test keys that work on localhost: Turnstile site `1x00000000000000000000AA`, secret
  `1x0000000000000000000000000000000AA` (passes) or `2x0000000000000000000000000000000AA` (fails);
  Google's reCAPTCHA test keys accept any token

## Maps and addresses
- Google Maps is the core's maps module (`src/core/maps`; `modules: [..., 'maps']` in
  `src/site.config.ts`), off until switched on in Site settings → Features → Google Maps with its
  keys (`docs/deployment.md` → Google Maps). Off, every map and Map section is hidden and addresses
  are typed in by hand
- Maps: `MapEmbed` (Maps Embed API, the public maps key, lazy, with an "Open in Google Maps" link)
  for the office (a Map section with no place shows the address in Site settings → Company), and the Map section (`mapBlock`, drawn in `src/blocks/Map/Component.tsx`)
- Address suggestions: a form field named `line1`, `address` or `addressLine1` suggests addresses as
  people type (`AddressLookup`, through `/next/address/suggest` and `/place` on this site's server,
  which holds the encrypted lookup key: same site only, rate limited, one billed session per
  address, Google's attribution), and fills `line2`, `town` or `city`, `postcode` and `country`
- Checks on any form, by field name (`src/core/addresses/rules.ts`): postcodes in the shape of the
  form's `country` or the site's (UK, Irish, US and Canadian; tidied, e.g. SW1A 1AA), address
  lines and towns with real text, and phone numbers checked against the real numbering plans on the
  server with `libphonenumber-js` and saved as +44… (`src/core/addresses/phone.ts`). Messages are in
  Site settings → Forms
- Privacy policy, before switching maps on: under the website section, "Maps on our pages come
  from Google Maps and load with the page, so Google can see your IP address and may set its own
  cookies. When you type an address into one of our forms, what you type is sent to Google to
  suggest matching addresses."; and "Google, for maps and address suggestions" with the other
  providers

## Google reviews
- The core's reviews module (`src/core/reviews`; `modules: [..., 'reviews']` in `src/site.config.ts`),
  off until switched on in Site settings → Features → Google reviews and connected
  (`docs/deployment.md` → Google reviews). Off, not connected or not refreshed for 30 days, the
  reviews sections show their testimonials (or widget) instead
- The business's own reviews through Google's Business Profile APIs (no package): an admin signs in
  with the Google account that owns or manages the profile (`/next/google-reviews/…`, admins only;
  the refresh token kept encrypted in a hidden global, never sent to the browser), and a task every
  6 hours copies the profile's reviews into Google reviews: name, stars, words and date only, the
  reviewer's own words (never Google's translation), deleted when gone from Google
- Admins choose which show (new ones by a rule: four and five stars to start with; never one with no
  words) but can't add or reword one: the collection refuses creates, and Google's fields are read
  only. Names show as first name and initial unless set otherwise. Google's average and count, a
  link to the profile on Google Maps and one to leave a review come from Google too. No review
  structured data: Google ignores a business's own reviews marked up on its own site
- Privacy policy, before switching reviews on: under the website section, "Reviews on our pages
  come from our Google Business Profile, as their authors posted them on Google, with their first
  name and initial."; and "Google, for the reviews we show" with the other providers

## TikTok videos
- The core's tiktok module (`src/core/tiktok`; `modules: [..., 'tiktok']` in `src/site.config.ts`), on
  unless switched off in Site settings → Features → TikTok videos (the account's username, followers
  line, photo and Follow button)
- TikTok videos: one link each, pasted from the app or a browser; the post's number, account and
  date come from the link, a share link is followed to its post, the same video is refused twice.
  Each has a title (for screen readers) and can have a cover photo
- The TikTok videos section (`tiktokFeed`, drawn by the core's `TikTokFeedSection` under the
  design's section header): the account, then the newest videos as cards in a row that scrolls
  sideways. TikTok's player loads only when someone presses play, so nothing loads from TikTok
  until then. Later: TikTok's Display API filling the list and covers (boilerplates PLAN.md → Later)
- Privacy policy: "Videos from our TikTok account play in TikTok's player, which loads only when
  you press play and may set TikTok's cookies." with TikTok among the providers

## Mailing list and newsletters
- Subscribers (`src/core/mailing-list`): sign-ups through the core's forms, unsubscribing on
  `/unsubscribe`, CSV export, and imports from a spreadsheet (Subscribers → Import from a
  spreadsheet): CSV with First Name, Last Name, Email, Mobile Number and Status, checked first (new,
  updated, kept unsubscribed, refused rows with reasons). New subscribed people need the admin's
  tick that they agreed, saved on each as their consent record with the file, date and admin. Known
  people only get missing details; someone unsubscribed stays so. Up to 5,000 rows or 2 MB a file.
  Emails are kept lowercase; mobiles are saved as +44…
- Newsletters are the core's newsletters module (`src/core/newsletters`; `modules: [...,
  'newsletters']`), off until switched on in Site settings → Features with a full access Resend key
  in Email → Newsletter (`docs/deployment.md` → Newsletters). The Subscribers are the list; Resend
  holds a copy in one segment (named after the site, `-staging` added when `EMAIL_OVERRIDE_TO` is
  set) and sends the newsletters
- Copying to Resend: each sign-up, change or delete goes in the background after the save, its
  result saved on the subscriber; imports and "Copy everyone to Resend" go as one contact import.
  Nobody who unsubscribed in Resend is ever subscribed again from here, except someone signing up
  again on the site (a new consent). Unsubscribes come back by a signed webhook
  (`/next/resend-webhook`, `contact.updated`). Staging only ever touches contacts on
  `EMAIL_OVERRIDE_TO`'s domain
- Newsletters (Newsletters in the admin): drafts and versions like pages, sections each with
  "Include in this newsletter": the core's (heading and text, text and image, image, button,
  divider, spacer) and this site's (`src/core.newsletters.ts`: services and news posts), drawn in the email design
  for the preview beside the editor, test emails and the Resend broadcast. `{firstName}` becomes
  each person's first name. Sent once (now or at a time within 30 days), then locked and kept with
  the numbers that need no consent (sent, delivered, bounced, marked as spam, unsubscribed, not
  sent). No opens or clicks: they need tracking, which needs consent
- Privacy policy, before the first newsletter: "We send our newsletters through Resend, which
  stores your name and email address to send them and to record if an email bounces, is marked as
  spam or you unsubscribe. Our newsletters don't track whether you open them or which links you
  press."; and "Resend, for sending our newsletters" with the other providers
- Testing locally: `RESEND_API_URL` points the Resend client at a stand-in

## Email
- Every email is drawn by `renderEmail` (`src/core/email/template.ts`) from the Email global's
  Design tab (`src/core/email/EmailSettings.ts`, previewed at `/next/email-preview` through Live
  Preview), in the palette from `src/site.config.ts`; form emails pass through `brandFormEmails`
  (`src/core/email/formEmails.ts`), application emails through `src/utilities/applicationEmails.ts`.
  A form email with "Email to" left empty goes to Email → Sending → "Send form notifications to"
- Sent by Resend or SMTP, chosen under Email → Sending. Locally, start the server with
  `EMAIL_PREVIEW_DIR=<folder>` to get each email as an .html file, or use SMTP with Mailpit
  (`docker run --rm -p 1025:1025 -p 8025:8025 axllent/mailpit`, server `localhost`, port 1025)
- Keys entered in the admin are stored encrypted with `PAYLOAD_SECRET` (`src/core/secrets.ts`):
  changing it means re-entering them
