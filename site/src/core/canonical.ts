import { site } from '@/site.config'

/**
 * A page's address as the site writes it: with the trailing slash on a site that uses them
 * (src/site.config.ts → trailingSlash, as next.config.ts), so the sitemap, llms.txt, canonical
 * links and redirects point at the address itself rather than at Next's redirect to it. A file
 * (`/sitemap.xml`), an address with a query or fragment, and anything not starting with `/` are
 * left as they are.
 */
export const canonicalPath = (path: string) =>
  site.trailingSlash && path.startsWith('/') && !/[?#]|\/$|\.[a-z0-9]+$/i.test(path)
    ? `${path}/`
    : path
