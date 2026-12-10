import type { ModuleName } from './site'

import { site } from '@/site.config'

// The optional core modules a site has (src/site.config.ts → modules). No server code: the
// browser, the Payload config and the proxy read it too. Whether a module the site has is switched
// on is `featureEnabled()` (./features.ts), from Site settings → Features.

/**
 * The modules this site has. Read as a list of module names: a site with none (`modules: []`) would
 * otherwise type its entries as `never`.
 */
export const siteModules = site.modules as readonly ModuleName[]

/** Whether this site has the module at all (its collections, blocks and pages exist). */
export const hasModule = (name: ModuleName) => siteModules.includes(name)

/**
 * Whether each module is on before anyone switches it in Site settings → Features. Careers,
 * galleries and TikTok videos show once a site has them; Google Maps, newsletters and Google reviews
 * (and later the shop) wait for their keys or a connection, so they're off until switched on.
 */
export const moduleDefaults: Record<ModuleName, boolean> = {
  careers: true,
  galleries: true,
  maps: false,
  newsletters: false,
  reviews: false,
  tiktok: true,
}

/** Whether a module is switched on in Site settings (as read, or cached), or else its default. */
export const isModuleOn = (settings: object | null | undefined, name: ModuleName): boolean => {
  // Any object: a site with no modules has no Features tab, so its settings type has no
  // `features` to match (and TypeScript refuses a type with nothing in common)
  const features = (settings as { features?: unknown } | null | undefined)?.features as
    Record<string, { enabled?: boolean | null }> | undefined
  const enabled = features?.[name]?.enabled
  return typeof enabled === 'boolean' ? enabled : moduleDefaults[name]
}

/** The collections with public pages each module adds, to know which module a link points into. */
export const moduleCollections: Record<ModuleName, string[]> = {
  careers: ['jobs'],
  galleries: ['galleries'],
  maps: [],
  newsletters: [],
  reviews: [],
  tiktok: [],
}

/** The module a collection belongs to, if any. */
export const moduleOf = (collection: string | null | undefined) =>
  (Object.entries(moduleCollections) as [ModuleName, string[]][]).find(([, slugs]) =>
    slugs.includes(collection ?? ''),
  )?.[0] ?? null

/** What each module is called in the admin, and what it does there. */
export const moduleInfo: Record<
  ModuleName,
  { label: string; description: string; toggle?: string }
> = {
  careers: {
    label: 'Careers',
    description:
      'Jobs with their own pages, the job list and application form, applications with CVs. Off: job pages and the list are hidden, applications are refused and jobs leave the sitemap. Jobs and applications stay in the admin.',
  },
  galleries: {
    label: 'Galleries',
    description:
      'Sets of photos and videos with their own pages, the Gallery and Gallery index sections. Off: gallery pages and sections are hidden and leave the sitemap. Galleries stay in the admin.',
  },
  maps: {
    label: 'Google Maps',
    toggle: 'Use Google Maps',
    description:
      'Maps in Map sections and of addresses (venues, offices), and address suggestions as people type an address into a form. Make both keys in Google Cloud (docs/deployment.md → Google Maps). Off: maps and Map sections are hidden and addresses are typed in by hand. Without the maps key, maps show only an "Open in Google Maps" link.',
  },
  newsletters: {
    label: 'Newsletters',
    toggle: 'Use newsletters with Resend',
    description:
      'Newsletters built from sections in the email design and sent to the mailing list through Resend, with the list kept in step with a Resend segment (unsubscribes come back by its webhook). Needs a full access Resend key and the webhook under Email → Newsletter (docs/deployment.md → Newsletters). Off: nothing goes to Resend, and Newsletters stay in the admin.',
  },
  reviews: {
    label: 'Google reviews',
    toggle: 'Show Google reviews',
    description:
      'The business’s own reviews from its Google Business Profile, brought in by signing in with the Google account that owns or manages the profile, refreshed every 6 hours, and shown in the reviews sections in the site’s design. Choose which show under Google reviews; their words can’t be changed. Needs Shad Digital’s Google Cloud client (docs/deployment.md → Google reviews). Off: the reviews sections show their testimonials or widget instead.',
  },
  tiktok: {
    label: 'TikTok videos',
    toggle: 'Show TikTok videos',
    description:
      'Videos pasted in from TikTok (TikTok videos, newest first), shown as cards in the TikTok sections: each video’s cover photo, or its title, with a play button. TikTok’s player (and its cookies) loads only when someone presses play. Off: the TikTok sections show their widget, or nothing. The videos stay in the admin.',
  },
}
