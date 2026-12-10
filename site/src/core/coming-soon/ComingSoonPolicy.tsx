import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'

import RichText from '@/components/RichText'
import { site } from '@/site.config'

import { PrivacyDialog } from './PrivacyDialog'
import { withoutSlash } from '../paths'

type RichTextData = React.ComponentProps<typeof RichText>['data']

/**
 * Every rich text in a block, in order, wherever the block keeps it (a `text` field, a Content
 * block's columns). Related documents the query filled in are skipped: their text isn't the page's.
 */
const richTextsOf = (value: unknown): RichTextData[] => {
  if (!value || typeof value !== 'object') return []
  if (Array.isArray(value)) return value.flatMap(richTextsOf)
  if ('root' in value) return [value as RichTextData]
  if ('createdAt' in value) return []
  return Object.values(value).flatMap(richTextsOf)
}

type Props = {
  children: React.ReactNode
  /** The page's `?open=` (src/proxy.ts sends links to the policy here with `open=privacy`) */
  open?: string
}

/**
 * Wraps the coming soon page so the privacy policy opens over it as a popup (the sign-up form's
 * policy link, and any link to `site.privacyPolicyPath`, which the proxy brings here). The text is
 * the published policy page's rich text sections. With no published policy, nothing changes.
 */
export async function ComingSoonPolicy({ children, open }: Props) {
  const payload = await getPayload({ config: configPromise })
  const {
    docs: [policy],
  } = await payload.find({
    collection: 'pages',
    depth: 1,
    limit: 1,
    overrideAccess: false,
    pagination: false,
    select: { layout: true, title: true },
    where: { slug: { equals: withoutSlash(site.privacyPolicyPath).replace(/^\//, '') } },
  })
  if (!policy) return <>{children}</>

  const sections = ((policy.layout ?? []) as unknown as Record<string, unknown>[]).flatMap(
    (block, i) =>
      richTextsOf(block).map((text, j) => (
        <RichText data={text} key={`${String(block.id ?? i)}-${j}`} prose />
      )),
  )

  return (
    <PrivacyDialog initiallyOpen={open === 'privacy'} policy={sections} title={policy.title}>
      {children}
    </PrivacyDialog>
  )
}
