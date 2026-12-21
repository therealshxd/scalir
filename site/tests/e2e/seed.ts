// Test pages and roadmap entries for tests/e2e, written through the Local API into whatever
// DATABASE_URI points at (a throwaway local database, never staging or live):
//   pnpm payload run tests/e2e/seed.ts
import configPromise from '@payload-config'
import { getPayload } from 'payload'

const payload = await getPayload({ config: configPromise })

const section = (extra: Record<string, unknown> = {}) => ({
  blockType: 'appSection' as const,
  app: 'image-optimiser' as const,
  // Everything optional left empty, as Payload stores it
  goal: null,
  format: null,
  fullSize: null,
  fitWithin: null,
  maxMB: null,
  qualityFloor: null,
  showFullApp: true,
  rememberSettings: false,
  anchor: 'tool',
  note: null,
  ...extra,
})

const pages: { slug: string; title: string; layout: unknown[] }[] = [
  { slug: 'e2e-tool', title: 'E2E tool', layout: [section()] },
  { slug: 'e2e-null', title: 'E2E null fields', layout: [section({ anchor: null, showFullApp: null })] },
  {
    slug: 'e2e-two',
    title: 'E2E two sections',
    layout: [section(), section({ goal: 'email', note: 'The second tool.' })],
  },
  {
    slug: 'e2e-convert',
    title: 'E2E convert',
    layout: [section({ format: 'jpeg', fullSize: true, maxMB: 10, note: 'Preconfigured for HEIC → JPG at full size.' })],
  },
  { slug: 'e2e-100kb', title: 'E2E 100KB', layout: [section({ fitWithin: 1280, maxMB: 0.1, qualityFloor: 50 })] },
  {
    slug: 'e2e-roadmap',
    title: 'E2E roadmap',
    layout: [
      {
        blockType: 'roadmap' as const,
        heading: 'Roadmap',
        statuses: ['shipped', 'next'],
        app: 'all',
        groups: [{ status: 'shipped', note: "The free tool you're using today." }],
      },
    ],
  },
]

const context = { disableRevalidate: true }
for (const p of pages) {
  await payload.delete({ collection: 'pages', context, where: { slug: { equals: p.slug } } })
  await payload.create({
    collection: 'pages',
    data: {
      title: p.title,
      slug: p.slug,
      hero: { type: 'none' },
      layout: p.layout,
      _status: 'published',
    } as never,
    context,
  })
}

await payload.delete({ collection: 'roadmap-items', where: { title: { like: 'E2E ' } } })
const items = [
  { title: 'E2E before and after', status: 'shipped', app: 'image-optimiser', shippedIn: 'Shipped in 1.3.6' },
  { title: 'E2E PDF compression', status: 'next', app: 'pdf-compressor' },
  { title: 'E2E more formats', status: 'later', app: 'scalir' },
] as const
for (const data of items) await payload.create({ collection: 'roadmap-items', data: { ...data } })

// The coming soon page off, so the test pages show (also set COMING_SOON=false for the server)
await payload.updateGlobal({ slug: 'coming-soon', data: { show: false }, context })

console.log('seeded')
process.exit(0)
