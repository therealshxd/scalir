import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { extraLlmsSections, publicCollections } from '@/core.content'
import { contactCards } from '@/core/contacts'
import { comingSoonActive } from '@/core/coming-soon/active'
import { isNoindex } from '@/core/flags'
import { switchedOn } from '@/core/features'
import { type AnyDoc, defaultSummary, liveCollections } from '@/core/seo/content'
import { siteName } from '@/core/seo/meta'
import { canonicalPath } from '@/core/canonical'
import { getServerSideURL } from '@/core/url'
import { site } from '@/site.config'

// /llms.txt (llmstxt.org): a plain-text summary of the site for AI assistants and answer engines,
// built from the CMS on each request, so it changes when the site does. It lists only what is
// published and not hidden from search engines, and doesn't exist while NOINDEX is on.
export const dynamic = 'force-dynamic'

const oneLine = (s?: string | null) => (s || '').replace(/\s*\n\s*/g, ' ').trim()

export async function GET(): Promise<Response> {
  if (isNoindex()) return new Response('Not found', { status: 404 })

  const url = getServerSideURL()
  const payload = await getPayload({ config: configPromise })
  const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
  const name = siteName(settings)
  const description = oneLine(settings.seo?.defaults?.description || site.description)

  if (await comingSoonActive())
    return text(`# ${name}\n\n> ${description}\n\nWebsite coming soon: ${url}\n`)

  const lines: string[] = [`# ${name}`, '', `> ${description}`, '']
  const facts = [
    settings.legalName && settings.legalName !== name && `${settings.legalName}.`,
    site.locality && `Based in ${site.locality}, ${site.countryName}.`,
  ].filter(Boolean) as string[]
  if (facts.length) lines.push(...facts, '')

  const contacts = contactCards(settings).filter((c) => c.phoneDisplay || c.email)
  if (contacts.length) {
    lines.push('## Contact', '')
    for (const c of contacts) {
      const ways = [c.phoneDisplay && `phone ${c.phoneDisplay}`, c.email && `email ${c.email}`]
      lines.push(`- ${c.label}: ${ways.filter(Boolean).join(', ')}`)
    }
    lines.push('')
  }

  // Every collection's items, read at once
  const listed = (await switchedOn(liveCollections(publicCollections))).filter(
    (c) => c.llms !== false,
  )
  const [found, extras] = await Promise.all([
    Promise.all(
      listed.map((collection) => {
        const llms = collection.llms || {}
        return payload.find({
          collection: collection.slug,
          depth: 0,
          limit: llms.limit ?? 100,
          overrideAccess: false,
          pagination: false,
          sort: llms.sort,
          where: { 'meta.noindex': { not_equals: true } },
        })
      }),
    ),
    extraLlmsSections(payload),
  ])

  listed.forEach((collection, i) => {
    const llms = collection.llms || {}
    const items = (found[i].docs as AnyDoc[]).flatMap((doc) => {
      const path = collection.path(doc)
      if (!path || path === '/') return []
      const title = oneLine(doc.title ?? doc.name)
      const summary = oneLine((llms.summary ?? defaultSummary)(doc))
      return [`- [${title}](${url}${canonicalPath(path)})${summary ? `: ${summary}` : ''}`]
    })
    if (items.length) lines.push(`## ${collection.label}`, '', ...items, '')
  })

  for (const section of extras) {
    if (section.lines.length) lines.push(`## ${section.heading}`, '', ...section.lines, '')
  }

  return text(lines.join('\n'))
}

const text = (body: string) =>
  new Response(body, {
    headers: {
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Content-Type': 'text/plain; charset=utf-8',
    },
  })
