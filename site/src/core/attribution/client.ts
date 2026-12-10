import { ATTRIBUTION_PARAMS, type Attribution, cleanAttribution } from './fields'

// The browser side of ./fields.ts. Keeping tags for the rest of the visit stores them in the
// browser (session storage), which UK law treats like a cookie: the Analytics component calls
// syncAttribution with the visitor's consent on every page. Without consent nothing is stored, and
// a form sends only the tags of the page it is on, which covers a campaign's own landing page.

const STORAGE_KEY = 'attribution'

/**
 * The latest tags seen while this page has been open, held in memory only (never stored), so they
 * can still be kept if the visitor accepts cookies on a later page than the one they landed on.
 */
let seen: Attribution | null = null

/** The tags in the address of the page being shown, if any. */
function fromAddress(): Attribution | null {
  const params = new URLSearchParams(window.location.search)
  const tags = Object.fromEntries(
    ATTRIBUTION_PARAMS.map((param) => [param, params.get(param) ?? '']).filter(([, v]) => v),
  )
  return cleanAttribution({ ...tags, landingPage: window.location.pathname })
}

/**
 * With consent (statistics or marketing cookies accepted), keeps the latest tags seen for the rest
 * of the visit, replacing older ones. Without it (not answered yet, said no, or asked again after
 * the trackers changed), forgets any kept before.
 */
export function syncAttribution(consented: boolean) {
  const here = fromAddress()
  if (here) seen = here
  try {
    if (!consented) sessionStorage.removeItem(STORAGE_KEY)
    else if (seen) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(seen))
  } catch {
    // Storage blocked: forms still send the page's own tags
  }
}

/** What a form sends: this page's tags, or else the ones kept for the visit. */
export function currentAttribution(): Attribution | null {
  if (typeof window === 'undefined') return null
  const here = fromAddress()
  if (here) return here
  try {
    return cleanAttribution(sessionStorage.getItem(STORAGE_KEY))
  } catch {
    return null
  }
}
