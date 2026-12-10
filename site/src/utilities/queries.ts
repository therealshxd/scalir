import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'

export const getRedirectFor = cache(async (url: string) => {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'redirects',
    depth: 1,
    limit: 1,
    pagination: false,
    where: { from: { equals: url } },
  })
  return docs[0] ?? null
})

/** The home page's SEO description: the site's one-line summary. */
export const getHomeDescription = cache(async () => {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'pages',
    overrideAccess: false,
    depth: 0,
    limit: 1,
    pagination: false,
    where: { slug: { equals: 'home' } },
    select: { meta: true, hero: true },
  })
  const home = docs[0]
  return home?.meta?.description || home?.hero?.lead || null
})
