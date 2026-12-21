/* eslint-disable @typescript-eslint/no-explicit-any -- seed data is plain JSON shaped like the collections */
import path from 'path'
import { fileURLToPath } from 'url'
import {
  commitTransaction,
  initTransaction,
  killTransaction,
  type CollectionSlug,
  type GlobalSlug,
  type Payload,
  type PayloadRequest,
  type Where,
} from 'payload'

import { site } from '@/site.config'
import { clearCachedGlobals } from '@/core/hooks'
import { uploadReq } from '@/core/seedUpload'

import type { Raw } from './scalir/blocks'
import { footer, header } from './scalir/navigation'
import { BESPOKE_FAQS, LANDING, ROUTES } from './scalir/landing.data'
import { landingPages } from './scalir/landing'
import { linkPages } from './scalir/linkPages'
import { MEDIA } from './scalir/media'
import { BESPOKE } from './scalir/pages'
import { p, rich } from './scalir/richText'
import { ROADMAP } from './scalir/roadmap'
import { llmsIntro, siteSettings } from './scalir/settings'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const asset = (file: string) => path.resolve(dirname, 'assets', file)

const published = { _status: 'published' as const }
const ctx = { disableRevalidate: true }

/**
 * Imports Scalir's content: the 15 pages (same paths, titles, descriptions and headings as the old
 * site), their FAQs, the roadmap, the header and footer and the site settings. It only adds what is
 * missing (pages by path, FAQs by question, roadmap items by title, images by file name) and leaves
 * everything that exists alone, so running it twice changes nothing and never overwrites an edit.
 * The globals are only set on a site that had no pages. No users and no secrets.
 *
 * The same function runs from the server's start (src/instrumentation.ts, ALLOW_SEED=true on a site
 * with no pages), the admin dashboard's button and `pnpm import:scalir`. One database transaction:
 * if anything fails, nothing is changed (uploaded files can't be rolled back; a rerun reuses them).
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

type Id = number | string

const seedContent = async ({ payload, req }: { payload: Payload; req: PayloadRequest }) => {
  const log = (msg: string) => payload.logger.info(`— ${msg}`)
  payload.logger.info(`Importing ${site.name}'s content...`)

  const find = async (collection: CollectionSlug, where: Where) =>
    (await payload.find({ collection, where, limit: 1, depth: 0, draft: true, req, select: {} })).docs[0] as
      | { id: Id }
      | undefined

  const fresh = (await payload.count({ collection: 'pages', req })).totalDocs === 0

  // ---------------------------------------------------------------- images
  log('Images')
  const media: Record<string, Id> = {}
  for (const [key, m] of Object.entries(MEDIA)) {
    const existing = await find('media', { filename: { equals: m.file } })
    media[key] =
      existing?.id ??
      (
        await payload.create({
          collection: 'media',
          data: { alt: m.alt },
          filePath: asset(m.file),
          req: await uploadReq(payload),
          context: { ...ctx },
        })
      ).id
  }

  // ---------------------------------------------------------------- FAQs
  log('FAQs')
  const topicIds: Record<string, Id> = {}
  const faqIds: Record<string, Id[]> = {}
  const groups: [string, string, { q: string; a: string; href?: string; linkText?: string }[]][] = [
    ['home', 'Homepage', BESPOKE_FAQS.home],
    ['features', 'Features', BESPOKE_FAQS.features],
    ['download', 'Download', BESPOKE_FAQS.download],
    ['self-hosting', 'Self-hosting', BESPOKE_FAQS['self-hosting']],
    ...LANDING.map((l): [string, string, { q: string; a: string }[]] => [l.id, l.crumb, l.faq]),
  ]
  for (const [key, topicName, items] of groups) {
    const topic =
      topicIds[topicName] ??
      (await find('faq-topics', { name: { equals: topicName } }))?.id ??
      (await payload.create({ collection: 'faq-topics', data: { name: topicName }, req })).id
    topicIds[topicName] = topic
    faqIds[key] = []
    for (const item of items) {
      const existing = await find('faqs', { question: { equals: item.q } })
      const answer = rich(p(item.href ? `${item.a}\u00a0[${item.linkText}](${item.href})` : item.a))
      faqIds[key].push(
        existing?.id ??
          (
            await payload.create({
              collection: 'faqs',
              data: { ...published, question: item.q, topic, answer } as any,
              req,
              context: ctx,
            })
          ).id,
      )
    }
  }

  // ---------------------------------------------------------------- pages
  log('Pages')
  const resolve = (layout: Raw[]): Raw[] =>
    layout.map((b) => {
      const out: Raw = { ...b }
      if (b.image) out.image = media[b.image]
      if (b.blockType === 'faq') out.questions = (b.questions as string[]).flatMap((k) => faqIds[k])
      return out
    })

  const pages: { path: string; slug: string; folder?: 'convert'; layout: Raw[] }[] = [
    ...ROUTES.filter((r) => r.kind === 'bespoke').map((r) => ({
      path: r.path,
      slug: BESPOKE[r.path].slug,
      layout: BESPOKE[r.path].layout(),
    })),
    ...landingPages().map(({ page, slug, layout }) => ({
      path: page.path,
      slug,
      folder: page.path.startsWith('/convert/') ? ('convert' as const) : undefined,
      layout,
    })),
  ]
  // Pass 1 creates each missing page with just its page intro, so every page has an id; pass 2
  // fills in the sections, turning links to pages into page references (they follow a page when
  // its address changes)
  const pageIds: Record<string, Id> = {}
  for (const pg of pages) {
    pageIds[pg.path] = (await find('pages', { path: { equals: pg.path } }))?.id as Id
  }
  const created: typeof pages = []
  for (const pg of pages) {
    if (pageIds[pg.path]) continue
    const route = ROUTES.find((r) => r.path === pg.path)!
    const intro = pg.layout.find((b) => b.blockType === 'pageIntro')!
    const doc = await payload.create({
      collection: 'pages',
      data: {
        ...published,
        title: route.crumb,
        breadcrumb: route.crumb,
        slug: pg.slug,
        folder: pg.folder ?? null,
        hero: { type: 'none' },
        layout: [{ blockType: 'pageIntro', heading: intro.heading }],
        meta: { title: route.title, description: route.description },
      } as any,
      req,
      context: ctx,
    })
    pageIds[pg.path] = doc.id
    created.push(pg)
  }
  for (const pg of created) {
    await payload.update({
      collection: 'pages',
      id: pageIds[pg.path],
      data: { layout: linkPages(resolve(pg.layout), pageIds) } as any,
      req,
      context: ctx,
    })
  }

  // ---------------------------------------------------------------- roadmap
  log('Roadmap')
  for (const item of ROADMAP) {
    if (await find('roadmap-items' as CollectionSlug, { title: { equals: item.title } })) continue
    await payload.create({
      collection: 'roadmap-items' as CollectionSlug,
      data: { ...item } as any,
      req,
      context: ctx,
    })
  }

  // ---------------------------------------------------------------- globals (a fresh site only)
  if (fresh) {
    log('Site settings, header, footer, llms.txt introduction')
    await payload.updateGlobal({ slug: 'site-settings', data: siteSettings(media.logo) as any, req })
    await payload.updateGlobal({ slug: 'header', data: linkPages(header(), pageIds) as any, req })
    await payload.updateGlobal({ slug: 'footer', data: linkPages(footer(), pageIds) as any, req })
    await payload.updateGlobal({ slug: 'llms-intro' as GlobalSlug, data: llmsIntro as any, req })
    // A seeded site is staging; the live site switches the coming soon page on until launch
    await payload.updateGlobal({ slug: 'coming-soon', data: { show: false }, req })
  }

  payload.logger.info('Imported successfully.')
}
