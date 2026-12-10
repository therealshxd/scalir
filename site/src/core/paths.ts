// Addresses compared with or without their trailing slash: a site with `trailingSlash: true`
// (next.config.ts) is asked for /unsubscribe/ where its settings say /unsubscribe (Mia Alma Phase 7)

/** The path without its trailing slash ("/" stays "/"). */
export const withoutSlash = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path)

/** Whether two paths are the same page, slash or not. */
export const samePath = (a: string, b: string) => withoutSlash(a) === withoutSlash(b)
