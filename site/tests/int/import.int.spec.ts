// @vitest-environment node
// Runs the import against a real database (DATABASE_URI, an empty throwaway database such as
// scalir_content) through Payload's local API, twice. Needs the schema (dev push or migrations).
import config from '@payload-config'
import { createLocalReq, getPayload, type Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

import { seed } from '@/endpoints/seed'
import { LANDING, ROUTES } from '@/endpoints/seed/scalir/landing.data'

let payload: Payload
const run = async () => seed({ payload, req: await createLocalReq({}, payload) })
const counts = async () =>
  Object.fromEntries(
    await Promise.all(
      ['pages', 'faqs', 'faq-topics', 'media', 'roadmap-items', 'users'].map(async (c) => [
        c,
        (await payload.count({ collection: c as 'pages' })).totalDocs,
      ]),
    ),
  )

describe('Scalir import', () => {
  beforeAll(async () => {
    payload = await getPayload({ config })
    await run()
  }, 120_000)

  it('creates the 15 published pages with the old paths, titles, descriptions and h1s', async () => {
    const { docs } = await payload.find({ collection: 'pages', limit: 50, depth: 0, pagination: false })
    expect(docs).toHaveLength(15)
    for (const r of ROUTES) {
      const page = docs.find((d) => d.path === r.path)
      expect(page, r.path).toBeTruthy()
      expect(page!._status).toBe('published')
      expect(page!.meta?.title).toBe(r.title)
      expect(page!.meta?.description).toBe(r.description)
      const intros = (page!.layout ?? []).filter((b) => b.blockType === 'pageIntro')
      expect(intros).toHaveLength(1)
      const landing = LANDING.find((l) => l.path === r.path)
      if (landing) expect(intros[0].heading).toBe(landing.h1)
    }
  })

  it('presets the tool on landing pages', async () => {
    const find = async (path: string) =>
      (await payload.find({ collection: 'pages', where: { path: { equals: path } }, depth: 0 })).docs[0]
    const app = (page: Awaited<ReturnType<typeof find>>) =>
      (page.layout ?? []).find((b) => b.blockType === 'appSection') as unknown as Record<string, unknown>
    expect(app(await find('/convert/heic-to-jpg'))).toMatchObject({ format: 'jpeg', fullSize: true, maxMB: 10 })
    expect(app(await find('/compress-image-to-100kb'))).toMatchObject({ maxMB: 0.1, fitWithin: 1280, qualityFloor: 50 })
  })

  it('puts each FAQ on one page only', async () => {
    const { docs } = await payload.find({ collection: 'pages', limit: 50, depth: 0, pagination: false })
    const ids = docs.flatMap((d) =>
      (d.layout ?? []).flatMap((b) => (b.blockType === 'faq' ? (b.questions ?? []).map(String) : [])),
    )
    expect(ids.length).toBeGreaterThan(0)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('has the PDF compressor on the roadmap as Next, and seeds no users', async () => {
    const { docs } = await payload.find({ collection: 'roadmap-items', where: { app: { equals: 'pdf-compressor' } }, depth: 0 })
    expect(docs[0]?.status).toBe('next')
    expect((await counts()).users).toBe(0)
  })

  it('changes nothing when run again', async () => {
    const before = await counts()
    await run()
    expect(await counts()).toEqual(before)
  }, 120_000)
})
