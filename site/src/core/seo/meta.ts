import type { Metadata } from 'next'

import type { Media, SiteSetting } from '@/payload-types'
import { site } from '@/site.config'

import { getCachedGlobal } from '../cache'
import { isNoindex } from '../flags'
import { canonicalPath } from '../canonical'
import { getServerSideURL } from '../url'

/**
 * Search engines are kept out when the server says so (NOINDEX=true, staging: always, whatever
 * the admin says) or when Site settings → SEO → "Hide the whole site" is on (live, until launch).
 */
export const isHiddenFromSearch = (settings: Pick<SiteSetting, 'seo'>) =>
  isNoindex() || settings.seo?.search?.hideSite !== false

/** A media item as an absolute URL, at its share size when there is one. */
export const imageUrl = (image: Media | number | string | null | undefined) =>
  image && typeof image === 'object' && image.url
    ? new URL(image.sizes?.og?.url ?? image.url, getServerSideURL()).toString()
    : undefined

/**
 * A media item's own file as an absolute URL: for a logo, which the share size would crop to
 * 1200 by 630 (and, as a JPEG, put on black).
 */
export const originalImageUrl = (image: Media | number | string | null | undefined) =>
  image && typeof image === 'object' && image.url
    ? new URL(image.url, getServerSideURL()).toString()
    : undefined

/**
 * The sharing image for a page with none of its own: the one uploaded in Site settings → SEO, then
 * the site's own file (`site.shareImage`), if it has one.
 */
export const defaultShareImage = (settings: Pick<SiteSetting, 'seo'>) => {
  const uploaded = imageUrl(settings.seo?.defaults?.shareImage)
  if (uploaded || !site.shareImage) return uploaded
  try {
    return new URL(site.shareImage, getServerSideURL()).toString()
  } catch {
    // NEXT_PUBLIC_SERVER_URL is set to something that isn't an address
    return site.shareImage
  }
}

/** The site's name: Site settings → Company, then the site config. */
export const siteName = (settings: Pick<SiteSetting, 'companyName'>) =>
  settings.companyName || site.name

type SeoFields = {
  title?: string | null
  description?: string | null
  image?: Media | number | null
  noindex?: boolean | null
}

type OpenGraphType = 'website' | 'article' | 'profile'

/**
 * Metadata for one page. Each value comes from the item's SEO tab if filled in (a title typed
 * there is used exactly as written), then from the item itself (its title, text and main image),
 * then from Site settings → SEO.
 */
export async function buildMeta({
  meta,
  title,
  description,
  image,
  path,
  type = 'website',
}: {
  meta?: SeoFields | null
  /** The item's own title; the Site settings suffix is added */
  title?: string | null
  description?: string | null
  image?: Media | number | null
  path: string
  type?: OpenGraphType
}): Promise<Metadata> {
  const settings = await getCachedGlobal('site-settings', 1)()
  const defaults = settings.seo?.defaults
  const name = siteName(settings)
  const fullTitle = meta?.title || (title ? `${title}${defaults?.titleSuffix ?? ''}` : name)
  const desc = meta?.description || description || defaults?.description || site.description
  const shareImage = imageUrl(meta?.image) ?? imageUrl(image) ?? defaultShareImage(settings)
  const images = shareImage ? [{ url: shareImage }] : undefined

  return {
    alternates: { canonical: canonicalPath(path) },
    description: desc,
    openGraph: {
      description: desc,
      images,
      locale: site.locale.replace('-', '_'),
      siteName: name,
      title: fullTitle,
      type,
      url: canonicalPath(path),
    },
    // A page's own "Hide from search engines"; the whole-site switch is in siteMetadata
    ...(meta?.noindex ? { robots: { follow: true, index: false } } : {}),
    title: fullTitle,
    twitter: { card: 'summary_large_image', description: desc, images, title: fullTitle },
  }
}

/** The site-wide metadata root layouts start from: noindex, verification codes, defaults. */
export async function siteMetadata(): Promise<Metadata> {
  const settings = await getCachedGlobal('site-settings', 1)()
  const seo = settings.seo
  const name = siteName(settings)
  const description = seo?.defaults?.description || site.description
  const shareImage = defaultShareImage(settings)
  const google = seo?.google?.enabled ? seo.google.verification : null
  const bing = seo?.bing?.enabled ? seo.bing.verification : null

  return {
    description,
    metadataBase: new URL(getServerSideURL()),
    openGraph: {
      description,
      images: shareImage ? [{ url: shareImage }] : undefined,
      locale: site.locale.replace('-', '_'),
      siteName: name,
      title: name,
      type: 'website',
    },
    ...(isHiddenFromSearch(settings) ? { robots: { follow: false, index: false } } : {}),
    title: name,
    twitter: { card: 'summary_large_image' },
    verification: {
      ...(google ? { google } : {}),
      ...(bing ? { other: { 'msvalidate.01': bing } } : {}),
    },
  }
}
