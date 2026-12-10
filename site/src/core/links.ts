import type { FieldHook } from 'payload'

import { isModuleOn, moduleOf } from './modules'

type LinkValue = { type?: string | null; reference?: { relationTo?: string | null } | null }

/**
 * A link field's `afterRead` hook: a link to a page of a module that Site settings → Features has
 * switched off (a job while Careers is off) comes back with `moduleOff: true` beside its saved fields
 * (never written back), and the site's link component draws nothing for it, as for an unpublished
 * page. One Site settings read per request, however many links there are. No config imports: link
 * fields load with the Payload config.
 */
export const markSwitchedOffLinks: FieldHook = async ({ value, req, context }) => {
  const link = value as LinkValue | undefined
  const name = link?.type === 'reference' ? moduleOf(link.reference?.relationTo) : null
  if (!name || context?.skipModuleLinks) return value
  // Its own read (no `req`): passing `req` with a `context` would replace this request's context
  req.context.featureSettings ??= req.payload.findGlobal({
    slug: 'site-settings',
    context: { skipModuleLinks: true, skipPhoneLinks: true },
    depth: 0,
  })
  const settings = (await req.context.featureSettings) as { features?: unknown }
  return isModuleOn(settings, name) ? value : { ...link, moduleOff: true }
}
