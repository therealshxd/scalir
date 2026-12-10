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
import { buildMeta } from '@/core/seo/meta'
import { RenderHero } from '@/heros/RenderHero'

type Args = {
  params: Promise<{
    slug?: string
  }>
}

export default async function Page({ params: paramsPromise }: Args) {
  const { isEnabled: draft } = await draftMode()
  const { slug = 'home' } = await paramsPromise
  // Decode to support slugs with special characters
  const decodedSlug = decodeURIComponent(slug)
  const url = '/' + decodedSlug

  const page = await queryPageBySlug({ slug: decodedSlug })

  if (!page) {
    return <PayloadRedirects url={url} />
  }

  return (
    <article>
      {/* Allows redirects for valid pages too */}
      <PayloadRedirects disableNotFound url={url} />
      <EditTarget collection="pages" id={page.id} />
      {/* One FAQPage per page, from its FAQ sections */}
      <FAQPageJsonLd layout={page.layout?.filter((block) => !block.hideSection)} />
      {draft && <LivePreviewListener />}
      <RenderHero {...page.hero} />
      <RenderBlocks blocks={page.layout} />
    </article>
  )
}

export async function generateMetadata({ params: paramsPromise }: Args): Promise<Metadata> {
  const { slug = 'home' } = await paramsPromise
  const decodedSlug = decodeURIComponent(slug)
  const page = await queryPageBySlug({ slug: decodedSlug })

  if (!page) return {}
  const home = decodedSlug === 'home'
  return buildMeta({
    description: page.hero?.lead,
    image: page.hero?.media,
    meta: page.meta,
    path: home ? '/' : `/${decodedSlug}`,
    // The home page goes by the site's name alone
    title: home ? null : page.title,
  })
}

const queryPageBySlug = cache(async ({ slug }: { slug: string }) => {
  const { isEnabled: draft } = await draftMode()

  const payload = await getPayload({ config: configPromise })

  const result = await payload.find({
    collection: 'pages',
    draft,
    limit: 1,
    pagination: false,
    overrideAccess: draft,
    where: {
      slug: {
        equals: slug,
      },
    },
  })

  return result.docs?.[0] || null
})
