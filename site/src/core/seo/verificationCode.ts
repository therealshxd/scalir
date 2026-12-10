// No imports: Site settings uses this to clean up what is pasted, so it must not load the config.

/**
 * The code from whatever was pasted for Search Console or Bing: the whole <meta> tag, its
 * content="…" value, or the DNS form "google-site-verification=…". Null when empty.
 */
export function verificationCode(value: unknown) {
  if (typeof value !== 'string') return value ?? null
  const code = (value.match(/content=["']([^"']+)["']/)?.[1] ?? value)
    .trim()
    .replace(/^(google-site-verification|msvalidate\.01)=/i, '')
  return code || null
}
