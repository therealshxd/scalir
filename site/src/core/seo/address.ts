import { site } from '@/site.config'

import type { AddressMode } from '../site'

/** How the site's address is asked for and published, widened: a site's config narrows it */
export const addressMode = (): AddressMode | undefined => site.schema.address
