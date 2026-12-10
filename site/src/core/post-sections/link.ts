import type { CollectionSlug, Field, GroupField } from 'payload'

import { publicCollections } from '@/core.content'

import type { AnyDoc } from '../seo/content'
import { pathIn } from '../seo/content'
import type { SectionLink } from './types'

// A link in a post section: a page on the site (any collection with pages of its own, from
// src/core.content.ts, so it follows the page if its address changes) or a typed address. The
// core's own, as each boilerplate's `link()` field differs. No config imports: blocks load with
// the Payload config.

/** Addresses a typed link may use: a path on this site, a web address, email or phone */
const SAFE = /^(\/(?![\/\\])|#|https?:\/\/|mailto:|tel:)/i

export const checkAddress = (value: unknown) => {
  const url = String(value ?? '').trim()
  if (!url) return 'Type an address, e.g. /contact or https://…'
  return SAFE.test(url) || 'Start it with /, https://, mailto: or tel:'
}

export const sectionLinkField = ({
  name = 'link',
  label = 'Button',
  optional = false,
}: {
  name?: string
  label?: string
  /** Left empty, there is no button */
  optional?: boolean
} = {}): GroupField => {
  const used = (s: Partial<SectionLink> | undefined) => !optional || Boolean(s?.label?.trim())
  const fields: Field[] = [
    {
      type: 'row',
      fields: [
        {
          name: 'label',
          type: 'text',
          label: 'Words on the button',
          required: !optional,
          admin: {
            width: '50%',
            description: optional ? 'Optional: leave empty for no button.' : undefined,
          },
        },
        {
          name: 'type',
          type: 'radio',
          label: 'Goes to',
          defaultValue: 'internal',
          options: [
            { label: 'A page on this site', value: 'internal' },
            { label: 'An address', value: 'custom' },
          ],
          admin: { layout: 'horizontal', width: '50%' },
        },
      ],
    },
    {
      name: 'reference',
      type: 'relationship',
      label: 'Page',
      relationTo: publicCollections.map((c) => c.slug) as CollectionSlug[],
      admin: { condition: (_, s) => s?.type !== 'custom' && used(s) },
      validate: ((value: unknown, { siblingData }: { siblingData: Partial<SectionLink> }) =>
        siblingData?.type === 'custom' ||
        !used(siblingData) ||
        Boolean(value) ||
        'Choose a page.') as never,
    },
    {
      name: 'url',
      type: 'text',
      label: 'Address',
      admin: {
        condition: (_, s) => s?.type === 'custom' && used(s),
        description: 'e.g. /contact, https://… or mailto:hello@…',
      },
      validate: ((value: unknown, { siblingData }: { siblingData: Partial<SectionLink> }) =>
        siblingData?.type !== 'custom' || !used(siblingData) || checkAddress(value)) as never,
    },
    {
      name: 'newTab',
      type: 'checkbox',
      label: 'Open in a new tab',
      admin: { condition: (_, s) => used(s) },
    },
  ]
  return { name, type: 'group', label, fields }
}

/**
 * Where a section link goes, or null when it goes nowhere: no words, a page not published (or
 * not loaded), or an address that isn't safe.
 */
export const sectionHref = (link?: SectionLink | null): string | null => {
  if (!link?.label?.trim()) return null
  if (link.type === 'custom') {
    const url = link.url?.trim()
    return url && SAFE.test(url) ? url : null
  }
  const ref = link.reference
  const doc = ref && typeof ref.value === 'object' ? (ref.value as AnyDoc | null) : null
  if (!doc || doc._status === 'draft') return null
  return pathIn(publicCollections, ref!.relationTo, doc)
}
