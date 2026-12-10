import { mediaUrl } from '@/core/media'

/**
 * An upload's address for the page, with `cacheTag` (its `updatedAt`) so a replaced file isn't
 * served from a cache: the core's `mediaUrl` (src/core/media.ts), under the name the template's
 * components use.
 */
export const getMediaUrl = mediaUrl
