/* eslint-disable @typescript-eslint/no-explicit-any -- seed data is plain JSON shaped like the collections */
import path from 'path'
import { fileURLToPath } from 'url'
import {
  commitTransaction,
  initTransaction,
  killTransaction,
  type CollectionSlug,
  type Payload,
  type PayloadRequest,
} from 'payload'

import { site } from '@/site.config'
import { clearCachedGlobals } from '@/core/hooks'
import { uploadReq } from '@/core/seedUpload'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const asset = (file: string) => path.resolve(dirname, 'assets', file)

// A bare starting point: the home page, the "Homepage" FAQ topic and the logo, with the header,
// footer and coming soon switch set. Scalir's own page content is entered in the admin (Plan 2,
// Task 10), never invented here. Form submissions, redirects and users are never cleared.
const cleared: CollectionSlug[] = ['pages', 'faqs', 'faq-topics']

const published = { _status: 'published' as const }
const ctx = { disableRevalidate: true }

/**
 * Replaces the site's content with the starter content, in one database
 * transaction: if anything fails, nothing is changed.
 */
export const seed = async ({ payload, req }: { payload: Payload; req: PayloadRequest }) => {
  const shouldCommit = await initTransaction(req)
  try {
    await seedContent({ payload, req })
    if (shouldCommit) {
      await commitTransaction(req)
      clearCachedGlobals()
    }
  } catch (error) {
    await killTransaction(req)
    throw error
  }
}

const seedContent = async ({ payload, req }: { payload: Payload; req: PayloadRequest }) => {
  const log = (msg: string) => payload.logger.info(`— ${msg}`)
  payload.logger.info(`Seeding starter content for ${site.name}...`)

  // ---------------------------------------------------------------- clear
  log('Clearing content collections')
  for (const collection of cleared) {
    await payload.db.deleteMany({ collection, req, where: {} })
    if (payload.collections[collection].config.versions) {
      await payload.db.deleteVersions({ collection, req, where: {} })
    }
  }
  // Old images are deleted at the very end (files can't be rolled back)
  const oldMedia = (
    await payload.find({
      collection: 'media',
      depth: 0,
      limit: 0,
      pagination: false,
      req,
      select: {},
    })
  ).docs.map((m) => m.id)

  // ---------------------------------------------------------------- media
  log('Uploading the logo')
  const logo = (
    await payload.create({
      collection: 'media',
      data: { alt: site.legalName },
      filePath: asset('logo.png'),
      req: await uploadReq(payload),
      context: { ...ctx },
    })
  ).id

  // ---------------------------------------------------------------- pages and FAQ topic
  log('Creating the home page and the Homepage FAQ topic')
  await payload.create({
    collection: 'pages',
    data: { ...published, title: 'Home', slug: 'home', hero: { type: 'none' }, layout: [] } as any,
    req,
    context: ctx,
  })
  await payload.create({ collection: 'faq-topics', data: { name: 'Homepage' }, req })

  // ---------------------------------------------------------------- globals
  log('Setting Site settings, Header and Footer')
  await payload.updateGlobal({
    slug: 'site-settings',
    data: { companyName: site.name, legalName: site.legalName, logo } as any,
    req,
  })
  await payload.updateGlobal({ slug: 'header', data: { navItems: [] } as any, req })
  await payload.updateGlobal({
    slug: 'footer',
    data: {
      exploreHeading: 'Explore',
      copyright: `© {year} ${site.legalName}. All rights reserved.`,
    } as any,
    req,
  })

  // A seeded site is staging, so its coming soon page starts off. The live site switches it on in
  // the admin until launch (Coming soon → "Show the coming soon page")
  await payload.updateGlobal({ slug: 'coming-soon', data: { show: false }, req })

  if (oldMedia.length) {
    log('Removing the previous images')
    await payload.delete({
      collection: 'media',
      where: { id: { in: oldMedia } },
      req,
      context: ctx,
    })
  }

  payload.logger.info('Seeded database successfully.')
}
