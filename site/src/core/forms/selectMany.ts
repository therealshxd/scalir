import type { Block } from 'payload'

/** The block's slug, and the `blockType` of its fields in a form */
export const SELECT_MANY = 'selectMany'

/**
 * "Select several": a drop-down where more than one answer can be chosen (the form builder's own
 * Select takes one). Every site's form builder has it (../plugins.ts); a site leaves it out with
 * `corePlugins({ formFields: { selectMany: false } })`. The answers are checked against the
 * options and saved as one line with commas between them (./fields.ts), so "{{name}}" in an email
 * and the submissions list read naturally.
 */
export const selectManyBlock: Block = {
  slug: SELECT_MANY,
  labels: { plural: 'Select several', singular: 'Select several' },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'name',
          type: 'text',
          admin: { width: '50%' },
          label: 'Name (lowercase, no special characters)',
          required: true,
        },
        { name: 'label', type: 'text', admin: { width: '50%' }, label: 'Label' },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'width',
          type: 'number',
          admin: { width: '50%' },
          label: 'Field Width (percentage)',
        },
        {
          name: 'placeholder',
          type: 'text',
          admin: {
            description: 'Shown in the empty field. Empty: the wording under Site settings → Forms.',
            width: '50%',
          },
          label: 'Placeholder',
        },
      ],
    },
    {
      name: 'options',
      type: 'array',
      admin: {
        description: 'People can choose as many as they like. The value is what gets saved.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'label', type: 'text', admin: { width: '50%' }, label: 'Label', required: true },
            { name: 'value', type: 'text', admin: { width: '50%' }, label: 'Value', required: true },
          ],
        },
      ],
      label: 'Options',
      labels: { plural: 'Options', singular: 'Option' },
    },
    { name: 'required', type: 'checkbox', label: 'Required' },
  ],
}
