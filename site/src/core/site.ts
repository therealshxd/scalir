// What the core needs to know about a site. Each site fills this in, in src/site.config.ts (see
// core/README.md in shad-digital-boilerplates). No server code: the coming soon page, client
// components and src/proxy.ts read it too.

/** How a site's address is asked for and published (`schema.address` below) */
export type AddressMode = boolean | 'area'

export type Option = { label: string; value: string }

/** A brand colour for emails, in hex (email clients don't read OKLCH or variables). */
export type BrandColour = { hex: string; label: string }

/** The parts of an email that take a brand colour. */
export type ColourRole =
  'background' | 'panel' | 'text' | 'muted' | 'heading' | 'accent' | 'button' | 'buttonText'

/** A key action counted by every analytics tool that is on (src/core/analytics/track.ts). */
export type AnalyticsEvent = {
  /** In the admin, e.g. "Ticket click" */
  label: string
  /** In sentences, e.g. "ticket clicks" */
  plural: string
  /** Meta Pixel's standard event for it, e.g. "Lead" or "InitiateCheckout" */
  meta?: string
  /** TikTok Pixel's standard event for it, e.g. "SubmitForm" or "ClickButton" */
  tiktok?: string
}

/**
 * The optional core modules (src/core/modules.ts). A site lists the ones it has in `modules`; one it
 * doesn't list adds no collections, blocks, pages or migrations. A listed one can still be switched
 * off in the admin (Site settings → Features).
 */
export type ModuleName = 'careers' | 'galleries' | 'maps' | 'newsletters' | 'reviews' | 'tiktok'

/** A licence or qualification the trade requires (careers: jobs, the filter, applications). */
export type Qualification = {
  /** Field label on jobs, the filter and the job page facts */
  label: string
  /** Put before a licence name in summaries, e.g. "SIA " */
  prefix: string
  /** Shown when a job needs none */
  noneLabel: string
  options: Option[]
  /** Applications: label for the applicant's licence or registration number */
  numberLabel: string
}

/**
 * Where src/proxy.ts sends a request for a host the site serves differently (`hostRoute` below):
 * the path inside the app to show instead. It skips the coming soon page.
 */
export type HostRoute = {
  /** A path in this app, starting with one `/`, e.g. `/preview-site/acme` */
  rewrite: string
  /** Keep search engines out (X-Robots-Tag), whatever NOINDEX says */
  noindex?: boolean
}

export type SiteConfig = {
  /** Trading name, used until Site settings says otherwise */
  name: string
  legalName?: string
  /** Live domain, no protocol */
  domain: string
  /**
   * Whether the site's addresses end in a slash (`/about/`), as its next.config.ts `trailingSlash`
   * says (e.g. a WordPress rebuild keeping its addresses). The sitemap, llms.txt, canonical links
   * and redirects then write every address that way, so none of them is one more redirect
   */
  trailingSlash?: boolean
  /** Staging domain, for the instructions beside spam protection keys */
  stagingDomain: string
  /** One line about the site: default description for search and shares */
  description: string
  /**
   * Optional. The site's own sharing image, a 1200 by 630 PNG or JPG under /public (e.g.
   * '/brand/share.png'): what a shared link shows when the page has no image and none is uploaded
   * in Site settings → SEO, so links look right from the first deploy, on any server
   */
  shareImage?: string
  /** e.g. 'en-GB' */
  locale: string
  /** ISO country code, e.g. 'GB' */
  country: string
  countryName: string
  /**
   * Town or city, for structured data and llms.txt. With `schema.address: 'area'`, the county or
   * region the business is based in
   */
  locality?: string
  timeZone: string

  /** What Google is told the site belongs to (schema.org type) */
  schema: {
    type:
      | 'Organization'
      | 'LocalBusiness'
      | 'ProfessionalService'
      | 'MusicGroup'
      | 'Person'
      | 'EventVenue'
    /**
     * `true`: ask for a street address, town, postcode and areas covered (a local business with
     * premises). `'area'`: a business that goes to its customers or works remotely, with no public
     * address: ask only for its county or region and the areas it covers
     */
    address?: AddressMode
  }

  /**
   * Paths still reachable while the coming soon page is up, e.g. the unsubscribe page. Not the
   * privacy policy: its page shows the site's menu, so it opens as a popup instead
   */
  comingSoonPublicPaths: string[]
  /**
   * Optional: hosts served by something other than the site's pages, e.g. shad.agency's previews at
   * `{slug}.shad.agency`. Called by src/proxy.ts with the request's host (lowercase, no port) and
   * path; return a route for those, nothing for the site as usual. Keep it plain (no server code)
   */
  hostRoute?: (host: string, pathname: string) => HostRoute | null | undefined
  /** The privacy policy page, e.g. '/privacy': the sign-up form links to it */
  privacyPolicyPath: string

  email: {
    /** The brand colours editors pick from in Email → Design, by key */
    palette: Record<string, BrandColour>
    /** Each part of the email's colour unless the design says otherwise (palette keys) */
    defaults: Record<ColourRole, string>
    /** Under the logo; editable in Email → Design */
    title: string
    /**
     * Optional. The site's own logo for emails, a PNG or JPG under /public (e.g.
     * '/brand/logo-email.png'): shown whenever no logo is uploaded in Email → Design, so a site's
     * emails carry its logo from the first one, on any server, with nothing to upload
     */
    logo?: string
    /** "{year}" becomes the current year */
    footerText: string
    /** Email-safe font stacks nearest the site's own */
    fonts: { display: string; body: string; displayUppercase: boolean }
    /** The sample emails in the admin preview and the test email */
    samples: {
      confirmation: string
      welcome: { subject: string; text: string }
      notification: { form: string; rows: [string, string][] }
    }
  }

  /** Key actions sent to analytics, by event name ("form_submit" and "sign_up" are used by the core) */
  analytics: {
    events: Record<string, AnalyticsEvent>
    /**
     * Pages whose visit counts as viewing content (Meta's and TikTok's ViewContent), as the start of
     * their path: `['/services/', '/case-studies/']`. Leave it out for none
     */
    viewContent?: string[]
    /**
     * Links whose click counts as `cta_click` (TikTok's ClickButton, when the site lists the event):
     * a page (`'/contact'`, whatever follows its #) or a part of any page (`'#book'`)
     */
    ctaLinks?: string[]
  }

  /** The optional core modules this site has (see ModuleName) */
  modules: ModuleName[]

  /**
   * Collections whose items have Duplicate: a draft copy, after a popup asking for its name and
   * slug (src/core/duplicate). Each must have drafts; every other collection has none
   */
  duplicate?: string[]

  /**
   * Where uploads live: 'disk' (public/media on the server's volume, the default) or 's3' (an
   * S3-compatible bucket such as Garage on the VPS, details in the S3_* environment variables:
   * src/core/storage.ts)
   */
  storage: 'disk' | 's3'

  /**
   * Optional, with `storage: 's3'`: the folder media sits in inside the bucket, `'media'` unless
   * set. `''` for a bucket whose files sit at its root (a site that used S3 before the core, e.g.
   * Jobs Surrey). Set it before the first upload: files already in the bucket don't move
   */
  mediaPrefix?: string

  /**
   * Optional: a role only some admins have, for a site whose editors aren't all full admins. With
   * it, only an admin whose `field` (a select with hasMany, or a text field) holds `value` can see
   * or change personal data (subscribers, applications, CVs, form submissions), email and security
   * settings, newsletters, the Google connection, another admin's two-factor, and anything whose
   * access is left unset (forms and redirects among them). Every other admin keeps the core's
   * content (jobs, FAQs, galleries); the site's own collections choose for themselves. Without it
   * every admin is a full admin
   */
  fullAdminRole?: { field: string; value: string }

  /**
   * Careers (with the careers module). `qualification` adds a "required licence" field to jobs (with
   * a filter) and a number field to applications, e.g. SIA licences or Gas Safe. null if the trade
   * has none; set it before the first migration
   */
  careers?: { qualification: Qualification | null }

  mailingList: {
    /** Where a sign-up came from, e.g. footer, coming soon page */
    sources: Option[]
    /**
     * Optional: sign-ups can be for one item, e.g. "Notify me" on an event with no tickets yet.
     * Subscribers get a list of them (`field`), and only published items in `collection` count.
     */
    attach?: { collection: string; field: string; label: string; description?: string }
  }
}

/** Checks a site config's shape and keeps its literal types (e.g. the analytics event names). */
export const defineSite = <const T extends SiteConfig>(site: T): T & SiteConfig => site

/** "a, b and c" */
export const listWords = (words: string[]) =>
  words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`
