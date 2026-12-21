import type { CollectionBeforeChangeHook } from 'payload'
import { ValidationError } from 'payload'

import type { Page } from '../../../payload-types'
import { checkPagePath, pagePath, pathTakenMessage } from '../../../utilities/pagePath'

type OtherPage = { id: number | string; title: string }
type FindOther = (path: string, id?: number | string) => Promise<{ docs: OtherPage[] }>

/**
 * The page's path, refused when the slug is reserved or another page already has the path. The
 * lookup is a parameter so the rule can be tested without a database.
 */
export async function buildPath(
  data: Pick<Partial<Page>, 'slug' | 'folder'>,
  id: number | string | undefined,
  findOther: FindOther,
): Promise<string | null> {
  const path = pagePath(data)
  if (!path) return null
  const reserved = checkPagePath(data)
  if (reserved) throw new Error(reserved)
  const { docs } = await findOther(path, id)
  if (docs[0]) throw new Error(pathTakenMessage(path, docs[0].title))
  return path
}

export const setPath: CollectionBeforeChangeHook<Page> = async ({
  data,
  originalDoc,
  req: { payload },
}) => {
  const merged = { slug: data.slug ?? originalDoc?.slug, folder: data.folder ?? originalDoc?.folder }
  // An explicit "none" (null) must win over the stored folder
  if ('folder' in data) merged.folder = data.folder
  try {
    data.path = await buildPath(merged, originalDoc?.id, async (path, id) =>
      payload.find({
        collection: 'pages',
        depth: 0,
        limit: 1,
        pagination: false,
        overrideAccess: true,
        select: { title: true },
        where: { and: [{ path: { equals: path } }, ...(id ? [{ id: { not_equals: id } }] : [])] },
      }),
    )
  } catch (error) {
    throw new ValidationError({
      errors: [{ path: 'slug', message: (error as Error).message }],
    })
  }
  return data
}
