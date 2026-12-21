import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { revalidatePath } from 'next/cache'

import type { Page } from '../../../payload-types'
import { pagePath } from '../../../utilities/pagePath'

const pathOf = (page: Pick<Page, 'slug' | 'folder' | 'path'> | null | undefined) =>
  page ? (page.path ?? pagePath(page)) : null

export const revalidatePage: CollectionAfterChangeHook<Page> = ({
  doc,
  previousDoc,
  req: { payload, context },
}) => {
  if (!context.disableRevalidate) {
    if (doc._status === 'published') {
      const path = pathOf(doc)

      if (path) {
        payload.logger.info(`Revalidating page at path: ${path}`)
        revalidatePath(path)
      }
    }

    // If the page was previously published, the old path needs revalidating when it went
    // unpublished or moved
    if (previousDoc?._status === 'published') {
      const oldPath = pathOf(previousDoc)
      if (oldPath && (doc._status !== 'published' || oldPath !== pathOf(doc))) {
        payload.logger.info(`Revalidating old page at path: ${oldPath}`)
        revalidatePath(oldPath)
      }
    }
  }
  return doc
}

export const revalidateDelete: CollectionAfterDeleteHook<Page> = ({ doc, req: { context } }) => {
  if (!context.disableRevalidate) {
    const path = pathOf(doc)
    if (path) revalidatePath(path)
  }

  return doc
}
