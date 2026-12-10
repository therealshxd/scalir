import type { PublicCollection } from '../seo/content'

import { galleryPath } from './paths'

/** Galleries in the sitemap, llms.txt and redirects (with the module: src/core/modules.ts). */
export const galleriesContent: PublicCollection = {
  slug: 'galleries' as PublicCollection['slug'],
  label: 'Galleries',
  path: galleryPath,
  priority: 0.5,
  llms: { sort: '-date' },
  feature: 'galleries',
}
