import type { CheckboxField, Field } from 'payload'

import { anchorField, hideSectionField } from '@/fields/section'

/** Every content section can be hidden and given an anchor. */
export const sectionBase: (CheckboxField | Field)[] = [hideSectionField, anchorField]

/** The text in a section's left-hand label column: an h2 and an optional line under it. */
export const labelFields = (opts: { headingRequired?: boolean } = {}): Field[] => [
  { name: 'heading', type: 'text', required: opts.headingRequired ?? true },
  { name: 'subheading', type: 'textarea', admin: { rows: 2 } },
]

/** Call-to-action buttons: a link (page, anchor such as /#tool, or any address) and its style. */
export const actionLinksField = (link: Field): Field => ({
  name: 'links',
  type: 'array',
  label: 'Buttons',
  admin: { initCollapsed: true, description: 'Optional call-to-action buttons.' },
  fields: [
    link,
    {
      name: 'style',
      type: 'select',
      defaultValue: 'primary',
      required: true,
      options: [
        { label: 'Primary (cyan)', value: 'primary' },
        { label: 'Secondary (outline)', value: 'secondary' },
      ],
    },
  ],
})

export const badgeField: Field = {
  name: 'badge',
  type: 'text',
  admin: { description: 'Optional short tag, such as "Available now" or "Recommended".' },
}
