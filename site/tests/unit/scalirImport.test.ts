// The import's data against the old site's sources (read at test time only; the server never
// reads ../apps). No database: the idempotence and page counts are checked in the integration test.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { BESPOKE_FAQS, LANDING, ROUTES } from '@/endpoints/seed/scalir/landing.data'
import { landingPages } from '@/endpoints/seed/scalir/landing'
import { BESPOKE } from '@/endpoints/seed/scalir/pages'
import { ROADMAP } from '@/endpoints/seed/scalir/roadmap'
import { UMAMI } from '@/endpoints/seed/scalir/settings'
import { inline } from '@/endpoints/seed/scalir/richText'

const lib = path.resolve(__dirname, '../../../apps/image-optimiser/src/lib')
const read = (f: string) => readFileSync(path.join(lib, f), 'utf8')
const json = (v: unknown) => JSON.stringify(v)
const text = (html: string) => {
  let prev
  do {
    prev = html
    html = html.replace(/<[^<>]*>/g, '')
  } while (html !== prev)
  return html
}

const SVELTE: Record<string, string> = {
  '/': 'Home.svelte',
  '/features': 'Features.svelte',
  '/roadmap': 'Roadmap.svelte',
  '/self-hosting': 'SelfHosting.svelte',
  '/download': 'Download.svelte',
  '/about': 'About.svelte',
  '/privacy': 'PrivacyPolicy.svelte',
}
const layouts = () => [
  ...ROUTES.filter((r) => r.kind === 'bespoke').map((r) => ({ path: r.path, layout: BESPOKE[r.path].layout() })),
  ...landingPages().map((l) => ({ path: l.page.path, layout: l.layout })),
]

describe('Scalir import data', () => {
  it('covers the 15 paths once each, as the old route list', () => {
    const paths = layouts().map((l) => l.path)
    expect(paths).toHaveLength(15)
    expect(new Set(paths).size).toBe(15)
    expect(paths.sort()).toEqual(ROUTES.map((r) => r.path).sort())
  })

  it('gives every page one page intro whose heading is the old h1', () => {
    for (const { path: p, layout } of layouts()) {
      const intros = layout.filter((b) => b.blockType === 'pageIntro')
      expect(intros, p).toHaveLength(1)
      const old = SVELTE[p]
        ? text(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(read(SVELTE[p]))![1]).replace(/\s+/g, ' ').trim()
        : LANDING.find((l) => l.path === p)!.h1
      expect(intros[0].heading.replace(/&amp;/g, '&')).toBe(old.replace(/&amp;/g, '&'))
    }
  })

  it('keeps every FAQ question and one FAQ section per page that had one', () => {
    for (const l of LANDING) expect(l.faq.length).toBeGreaterThan(0)
    const questions = Object.values(BESPOKE_FAQS).flat().map((f) => f.q)
    const source = read('seo.ts')
    for (const q of questions) expect(source).toContain(q)
    expect(questions).toHaveLength(9 + 4 + 3 + 3)
    for (const key of ['/', '/features', '/download', '/self-hosting']) {
      const faq = BESPOKE[key].layout().filter((b) => b.blockType === 'faq')
      expect(faq, key).toHaveLength(1)
    }
  })

  it('presets the tool as the old landing pages did', () => {
    const app = (id: string) => landingPages().find((l) => l.page.id === id)!.layout.find((b) => b.blockType === 'appSection')!
    expect(app('convert-heic-to-jpg')).toMatchObject({ format: 'jpeg', fullSize: true, maxMB: 10 })
    expect(app('compress-image-to-100kb')).toMatchObject({ maxMB: 0.1, fitWithin: 1280, qualityFloor: 50 })
    expect(app('compress-jpeg')).toMatchObject({ format: 'jpeg' })
    expect(app('compress-jpeg').maxMB).toBeUndefined()
  })

  it('has the PDF compressor as Next', () => {
    expect(ROADMAP.find((r) => r.app === 'pdf-compressor')).toMatchObject({ status: 'next' })
  })

  it('never points at scalir.org/app and states no stale instruction', () => {
    const all = json([layouts(), BESPOKE_FAQS, LANDING])
    expect(all).not.toMatch(/scalir\.org\/app/)
    expect(all).not.toMatch(/hit Optimise/i)
    expect(all).not.toMatch(/Install Scalir as a PWA or/)
  })

  it('uses the public scalir.org Umami website id from the old analytics file', () => {
    expect(read('analytics.ts')).toContain(`'scalir.org': '${UMAMI.websiteId}'`)
  })

  it('builds links, bold, italic and code from marked-up text', () => {
    const nodes = inline('a **b** *c* `d` [e](https://x.org)')
    expect(nodes.map((n) => [n.type, n.format ?? null])).toEqual([
      ['text', 0], ['text', 1], ['text', 0], ['text', 2], ['text', 0], ['text', 16], ['text', 0], ['link', ''],
    ])
  })
})
