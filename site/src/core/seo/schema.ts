import type { Media, SiteSetting } from '@/payload-types'
import { site } from '@/site.config'

import { canonicalPath } from '../canonical'
import { contactCards, mainEmail, mainPhone } from '../contacts'
import { getServerSideURL } from '../url'
import { addressMode } from './address'
import { defaultShareImage, imageUrl, originalImageUrl, siteName } from './meta'

// schema.org structured data (JSON-LD). Who runs the site is described once, in the root layout,
// with an @id that pages' own data (articles, events, services) point back to.

export const organisationId = () => `${getServerSideURL()}/#organization`

/** A pointer to the organisation, with its name for tools that don't follow @id. */
export const organisationRef = (settings: Pick<SiteSetting, 'companyName'>) => ({
  '@id': organisationId(),
  name: siteName(settings),
})

/** What a site adds about itself (services, team, a description), all optional. */
export type OrganisationExtras = {
  description?: string | null
  slogan?: string | null
  /** Merged into the organisation as they are, e.g. { hasOfferCatalog: … } or { member: … } */
  more?: Record<string, unknown>
}

/**
 * The organisation (of the type in src/site.config.ts) and the WebSite, on every page, from Site
 * settings → Company and SEO → Business details. Null when that card is switched off.
 */
export function organisationSchema(settings: SiteSetting, extras: OrganisationExtras = {}) {
  // The address fields only exist on sites that ask for them (site.schema.address: the full
  // address, or 'area' for the region and areas covered only)
  const org = settings.seo?.organisation as
    | (NonNullable<NonNullable<SiteSetting['seo']>['organisation']> & {
        streetAddress?: string | null
        locality?: string | null
        postcode?: string | null
        areasServed?: { area: string }[] | null
      })
    | undefined
  if (org?.enabled === false) return null
  const mode = addressMode()
  const url = getServerSideURL()
  const name = siteName(settings)
  const logo =
    originalImageUrl(org?.logo as Media | number | null | undefined) ?? `${url}/icon.png`
  const phone = mainPhone(settings)
  const email = mainEmail(settings)
  const sameAs = (settings.socials ?? []).map((s) => s.url).filter(Boolean)
  const contactPoint = contactCards(settings)
    .filter((c) => c.phoneDial || c.email)
    .map((c) => ({
      '@type': 'ContactPoint',
      contactType: c.label,
      ...(c.phoneDial && { telephone: c.phoneDial }),
      ...(c.email && { email: c.email }),
      areaServed: site.country,
      availableLanguage: site.locale,
    }))
  const areas = (org?.areasServed ?? []).map(({ area }) => ({ '@type': 'Place', name: area }))

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@id': organisationId(),
        '@type': site.schema.type,
        name,
        ...(settings.legalName && { legalName: settings.legalName }),
        ...(extras.description && { description: extras.description }),
        ...(extras.slogan && { slogan: extras.slogan.replace(/\s*\n\s*/g, ' ') }),
        url: `${url}/`,
        logo,
        image: defaultShareImage(settings) ?? logo,
        ...(phone && { telephone: phone.dial }),
        ...(email && { email }),
        ...(contactPoint.length && { contactPoint }),
        ...(mode === 'area'
          ? {
              // No public address: the region it is based in, and the areas it covers below
              address: {
                '@type': 'PostalAddress',
                addressRegion: org?.locality || site.locality,
                addressCountry: site.country,
              },
            }
          : mode && {
              address: {
                '@type': 'PostalAddress',
                ...(org?.streetAddress && { streetAddress: org.streetAddress }),
                addressLocality: org?.locality || site.locality,
                ...(org?.postcode && { postalCode: org.postcode }),
                addressCountry: site.country,
              },
            }),
        ...(areas.length && { areaServed: areas }),
        ...(sameAs.length && { sameAs }),
        ...extras.more,
      },
      {
        '@id': `${url}/#website`,
        '@type': 'WebSite',
        inLanguage: site.locale,
        name,
        publisher: { '@id': organisationId() },
        url: `${url}/`,
      },
    ],
  }
}

/** An article or news post. */
export function articleSchema(
  settings: SiteSetting,
  article: {
    title: string
    description?: string | null
    path: string
    image?: Media | number | null
    publishedAt?: string | null
    updatedAt: string
    author?: string | null
  },
) {
  const url = `${getServerSideURL()}${canonicalPath(article.path)}`
  const image = imageUrl(article.image)
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    ...(article.description && { description: article.description }),
    url,
    mainEntityOfPage: url,
    ...(image && { image }),
    ...(article.publishedAt && { datePublished: article.publishedAt }),
    dateModified: article.updatedAt,
    inLanguage: site.locale,
    author: article.author
      ? { '@type': 'Person', name: article.author }
      : { '@type': 'Organization', name: siteName(settings), url: `${getServerSideURL()}/` },
    publisher: organisationRef(settings),
  }
}

/** Breadcrumbs: each item is [name, path]. */
export const breadcrumbSchema = (items: [string, string][]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({
    '@type': 'ListItem',
    item: getServerSideURL() + canonicalPath(path),
    name,
    position: i + 1,
  })),
})

/** JSON for a <script type="application/ld+json">, safe inside HTML. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c')
