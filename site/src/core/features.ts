import type { PublicCollection } from './seo/content'
import type { ModuleName } from './site'

import { getCachedGlobal } from './cache'
import { hasModule, isModuleOn } from './modules'

/**
 * Whether a module is on: the site has it (src/site.config.ts → modules) and Site settings →
 * Features has it on (or, until someone switches it, its default: `moduleDefaults`). Server code only. Later the core's subscription permissions
 * decide which modules a site may switch on (boilerplates PLAN.md).
 */
export async function featureEnabled(name: ModuleName) {
  if (!hasModule(name)) return false
  return isModuleOn(await getCachedGlobal('site-settings')(), name)
}

/** The collections whose module (if any) is switched on, for the sitemap and llms.txt. */
export async function switchedOn(collections: PublicCollection[]) {
  const on = await Promise.all(
    collections.map((c) => (c.feature ? featureEnabled(c.feature) : true)),
  )
  return collections.filter((_, i) => on[i])
}
