import { getCachedGlobal } from '../cache'
import { isComingSoon } from '../flags'

/**
 * Whether the coming soon page is up, for server code: COMING_SOON=true on the server, or the
 * "Show the coming soon page" switch in the site's `coming-soon` global (on unless switched off).
 * The proxy can't load Payload, so it reads the switch through `./switch.ts` instead.
 */
export async function comingSoonActive() {
  if (isComingSoon()) return true
  const page = await getCachedGlobal('coming-soon')()
  return page.show !== false
}
