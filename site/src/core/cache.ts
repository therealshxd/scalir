import type { Config } from '@/payload-types'

import configPromise from '@payload-config'
import { createHash } from 'crypto'
import { type DataFromGlobalSlug, type Field, getPayload, type SanitizedConfig } from 'payload'
import { unstable_cache } from 'next/cache'

type Global = keyof Config['globals']

/**
 * Which database a cached copy came from. Next keeps `unstable_cache` in `.next/cache` across
 * builds and restarts, so without this a build pointed at another database (a second profile in
 * testing, a restored copy) served the first one's menus and settings (core/docs/LESSONS.md).
 */
export const databaseKey = createHash('sha1')
  .update(process.env.DATABASE_URI ?? '')
  .digest('hex')
  .slice(0, 12)

async function getGlobal<T extends Global>(slug: T, depth = 0): Promise<DataFromGlobalSlug<T>> {
  const payload = await getPayload({ config: configPromise })
  return payload.findGlobal({ slug, depth })
}

/** Every field name in a global, nested ones included: changes whenever its fields change. */
const fieldNames = (fields: Field[]): string[] =>
  fields.flatMap((field) => [
    'name' in field ? field.name : '',
    ...('fields' in field ? fieldNames(field.fields) : []),
    ...('tabs' in field ? field.tabs.flatMap((tab) => fieldNames(tab.fields)) : []),
  ])

const schemaKeys = new Map<string, string>()
const schemaKey = (config: SanitizedConfig, slug: Global) => {
  if (!schemaKeys.has(slug)) {
    const fields = config.globals.find((g) => g.slug === slug)?.fields ?? []
    const hash = createHash('sha1').update(fieldNames(fields).join(',')).digest('hex')
    schemaKeys.set(slug, hash.slice(0, 12))
  }
  return schemaKeys.get(slug)!
}

/**
 * A cached read of a global, cleared by its cache tag when it's saved (`revalidateGlobal` in
 * ./hooks.ts). The key includes the global's fields, so a copy cached before a field was added is
 * never served after, the depth, since a depth 0 copy has bare ids where a depth 1 copy has
 * images, and the database.
 */
export const getCachedGlobal =
  <T extends Global>(slug: T, depth = 0) =>
  async () => {
    const config = await configPromise
    return unstable_cache(
      async () => getGlobal<T>(slug, depth),
      [slug, schemaKey(config, slug), `depth-${depth}`, databaseKey],
      // `globals`: saving Site settings clears every global, since others are drawn from it (links
      // to a module switched off, phone numbers from contact cards)
      { tags: [`global_${slug}`, 'globals'] },
    )()
  }
