/** The site's own address, on the server. */
export const getServerSideURL = () =>
  process.env.NEXT_PUBLIC_SERVER_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:3000')

/** The site's own address, in the browser (where it is known for sure) or the server. */
export const getClientSideURL = () => {
  if (typeof window !== 'undefined') return window.location.origin
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  }
  return process.env.NEXT_PUBLIC_SERVER_URL || ''
}

/** A path on this site as a full address. */
export const absoluteUrl = (path: string) => new URL(path, getServerSideURL()).toString()
