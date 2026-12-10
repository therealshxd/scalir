import type { CheckboxField, Field } from 'payload'

/** Every block gets this toggle so any section can be switched off without deleting it. */
export const hideSectionField: CheckboxField = {
  name: 'hideSection',
  type: 'checkbox',
  label: 'Hide this section',
  defaultValue: false,
  admin: {
    description: 'Keeps the section and its content, but leaves it off the page.',
  },
}

export const anchorField: Field = {
  name: 'anchor',
  type: 'text',
  label: 'Anchor ID',
  admin: {
    description: 'Optional. Lets links jump here, e.g. "contact" for /#contact.',
  },
}

/** The eyebrow + heading + description header most design sections open with. */
export const sectionHeaderFields = ({
  description = true,
  eyebrowAccent = false,
}: { description?: boolean; eyebrowAccent?: boolean } = {}): Field[] => [
  {
    type: 'row',
    fields: [
      { name: 'eyebrow', type: 'text', admin: { width: '70%' } },
      {
        name: 'eyebrowAccent',
        type: 'checkbox',
        label: 'Gold eyebrow',
        defaultValue: eyebrowAccent,
        admin: { width: '30%', style: { alignSelf: 'flex-end' } },
      },
    ],
  },
  {
    name: 'heading',
    type: 'textarea',
    admin: { rows: 2, description: 'Line breaks are kept.' },
  },
  ...(description
    ? ([{ name: 'description', type: 'textarea', admin: { rows: 3 } }] satisfies Field[])
    : []),
]
