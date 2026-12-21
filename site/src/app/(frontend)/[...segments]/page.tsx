import type { Metadata } from 'next'
import configPromise from '@payload-config'
import { draftMode } from 'next/headers'
import { getPayload } from 'payload'
import React, { cache } from 'react'

import { RenderBlocks } from '@/blocks/RenderBlocks'
import { LivePreviewListener } from '@/components/LivePreviewListener'
import { FAQPageJsonLd } from '@/core/faqs/FAQSection'
import { EditTarget } from '@/core/admin-bar/EditTarget'
import { PayloadRedirects } from '@/core/redirects'
import { JsonLd } from '@/core/seo/JsonLd'
import { buildMeta } from '@/core/seo/meta'
import { breadcrumbSchema } from '@/core/seo/schema'
import { absoluteUrl } from '@/core/url'
import { RenderHero } from '@/heros/RenderHero'
import { requestPath } from '@/utilities/pagePath'

type Args = {
  // No segments on the home route, which shares this component
  params: Promise<{ segments?: string[] }>
}

export default async function Page({ params: paramsPromise }: Args) {
  const { isEnabled: draft } = await draftMode()
  const path = requestPath((await paramsPromise).segments)

  const page = await queryPageByPath({ path })

  if (!page) {
    return <PayloadRedirects url={path} />
  }

  return (
    <article>
      {/* Allows redirects for valid pages too */}
      <PayloadRedirects disableNotFound url={path} />
      <EditTarget collection="pages" id={page.id} />
      {/* One FAQPage per page, from its FAQ sections */}
      <FAQPageJsonLd layout={page.layout?.filter((block) => !block.hideSection)} />
      {path !== '/' && (
        <JsonLd
          data={breadcrumbSchema([
            ['Home', '/'],
            [page.breadcrumb, path],
          ])}
        />
      )}
      {path === '/' && <link rel="canonical" href={absoluteUrl('/')} />}
      {draft && <LivePreviewListener />}
      <RenderHero {...page.hero} />
      <RenderBlocks blocks={page.layout} page={{ breadcrumb: page.breadcrumb, path }} />
    </article>
  )
}

export async function generateMetadata({ params: paramsPromise }: Args): Promise<Metadata> {
  const path = requestPath((await paramsPromise).segments)
  const page = await queryPageByPath({ path })

  if (!page) return {}
  const metadata = await buildMeta({
    // The SEO tab's title and description are used exactly as written
    meta: page.meta,
    path,
    // The home page goes by the site's name alone
    title: path === '/' ? null : page.title,
  })
  // Next writes the home page's canonical without its slash; the page renders today's own
  // (https://scalir.org/) instead, below
  return path === '/' ? { ...metadata, alternates: { ...metadata.alternates, canonical: null } } : metadata
}

const queryPageByPath = cache(async ({ path }: { path: string }) => {
  const { isEnabled: draft } = await draftMode()

  const payload = await getPayload({ config: configPromise })

  const result = await payload.find({
    collection: 'pages',
    draft,
    limit: 1,
    pagination: false,
    // Visitors only ever get published pages (the collection's read access); a logged-in editor in
    // draft mode gets the draft
    overrideAccess: draft,
    where: {
      path: {
        equals: path,
      },
    },
  })

  return result.docs?.[0] || null
})
