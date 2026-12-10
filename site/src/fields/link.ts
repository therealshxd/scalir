import type { Field, FieldHook, GroupField } from 'payload'

import type { SiteSetting } from '@/payload-types'
import { contactPhone } from '@/core/contacts'
import { markSwitchedOffLinks } from '@/core/links'
import deepMerge from '@/utilities/deepMerge'

type LinkValue = { type?: string | null; contact?: string | null }

/**
 * "Phone number" links take their number from Site settings → Contact cards
 * when read, so a number is only ever edited in one place. The number is
 * added as `phoneHref` and `phoneNumber` beside the saved fields (never
 * written back, so the admin keeps "{number}" in the label); CMSLink uses
 * them. No number: no `phoneHref`, so the link doesn't render.
 */
const resolvePhoneLink: FieldHook = async ({ value, data, global, req }) => {
  const link = value as LinkValue | undefined
  if (link?.type !== 'phone') return value
  let settings: Pick<SiteSetting, 'contacts'> | undefined
  if (global?.slug === 'site-settings') {
    settings = data as SiteSetting
  } else {
    // One Site settings read per request, however many links resolve. Run as
    // its own read (no `req`): passing `req` with a `context` would replace
    // this request's context.
    req.context.contactSettings ??= req.payload.findGlobal({
      slug: 'site-settings',
      depth: 0,
      context: { skipPhoneLinks: true },
      select: { contacts: true },
    })
    settings = (await req.context.contactSettings) as Pick<SiteSetting, 'contacts'> | undefined
  }
  const phone = settings ? contactPhone(settings, link.contact) : null
  return {
    ...link,
    phoneHref: phone ? `tel:${phone.dial}` : null,
    phoneNumber: phone?.display ?? null,
  }
}

// Button styles from the Lovable design (src/components/ui/button.tsx variants)
export type LinkAppearances = 'brand' | 'heroOutline' | 'link'

export const appearanceOptions: Record<LinkAppearances, { label: string; value: string }> = {
  brand: { label: 'Gold button', value: 'brand' },
  heroOutline: { label: 'Outline button', value: 'heroOutline' },
  link: { label: 'Text link', value: 'link' },
}

type LinkType = (options?: {
  appearances?: LinkAppearances[] | false
  disableLabel?: boolean
  overrides?: Partial<GroupField>
}) => Field

export const link: LinkType = ({ appearances, disableLabel = false, overrides = {} } = {}) => {
  const linkResult: GroupField = {
    name: 'link',
    type: 'group',
    admin: {
      hideGutter: true,
    },
    hooks: {
      afterRead: [
        (args) => (args.context?.skipPhoneLinks ? args.value : resolvePhoneLink(args)),
        // A link to a job while Careers is switched off comes back marked, and isn't drawn
        markSwitchedOffLinks,
      ],
    },
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'type',
            type: 'radio',
            admin: {
              layout: 'horizontal',
              width: '50%',
            },
            defaultValue: 'reference',
            options: [
              { label: 'Internal link', value: 'reference' },
              { label: 'Custom URL', value: 'custom' },
              { label: 'Phone number', value: 'phone' },
            ],
          },
          {
            name: 'newTab',
            type: 'checkbox',
            admin: {
              style: { alignSelf: 'flex-end' },
              width: '50%',
            },
            label: 'Open in new tab',
          },
        ],
      },
    ],
  }

  const linkTypes: Field[] = [
    {
      name: 'reference',
      type: 'relationship',
      admin: {
        condition: (_, siblingData) => siblingData?.type === 'reference',
        width: '50%',
      },
      label: 'Document to link to',
      relationTo: ['pages'],
      required: true,
    },
    {
      name: 'url',
      type: 'text',
      admin: {
        condition: (_, siblingData) => siblingData?.type === 'custom',
        description:
          'A path ("/careers#apply"), an anchor ("#contact"), tel:, mailto: or a full URL.',
        width: '50%',
      },
      label: 'Custom URL',
      required: true,
      // tel: links must be dialable from anywhere, e.g. tel:+447407847917
      validate: (
        value: string | null | undefined,
        { siblingData }: { siblingData: { type?: string } },
      ) => {
        if (siblingData?.type !== 'custom') return true
        if (!value) return 'Enter a URL.'
        if (/^tel:/i.test(value) && !/^tel:\+[1-9]\d{6,14}$/.test(value.replace(/\s+/g, '')))
          return 'Phone links need the international format with no 0 after the +, e.g. tel:+447407847917. Or use the “Phone number” link type.'
        return true
      },
    },
    {
      name: 'contact',
      type: 'text',
      admin: {
        condition: (_, siblingData) => siblingData?.type === 'phone',
        description:
          'The label of a contact card in Site settings, e.g. Sales. Leave blank for the main number. Write {number} in the label to show it, e.g. “Call {number}”.',
        width: '50%',
      },
      label: 'Contact card',
    },
  ]

  if (!disableLabel) {
    linkResult.fields.push({
      type: 'row',
      fields: [
        ...linkTypes,
        {
          name: 'label',
          type: 'text',
          admin: { width: '50%' },
          label: 'Label',
          required: true,
        },
      ],
    })
  } else {
    linkResult.fields = [...linkResult.fields, ...linkTypes]
  }

  if (appearances !== false) {
    const appearanceOptionsToUse = (appearances || (['brand', 'heroOutline', 'link'] as const)).map(
      (appearance) => appearanceOptions[appearance],
    )

    linkResult.fields.push({
      type: 'row',
      fields: [
        {
          name: 'appearance',
          type: 'select',
          admin: { width: '50%' },
          defaultValue: appearanceOptionsToUse[0].value,
          options: appearanceOptionsToUse,
        },
        {
          name: 'arrow',
          type: 'checkbox',
          label: 'Show arrow',
          defaultValue: true,
          admin: {
            width: '50%',
            style: { alignSelf: 'flex-end' },
            description: 'Phone (tel:) links show a phone icon instead.',
          },
        },
      ],
    })
  }

  return deepMerge(linkResult, overrides)
}
