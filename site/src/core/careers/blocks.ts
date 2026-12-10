import type { Block, Field } from 'payload'

/** The section heading every careers section starts from, unless the site passes its own. */
const defaultHeader: Field[] = [
  { name: 'eyebrow', type: 'text' },
  { name: 'heading', type: 'text' },
  { name: 'description', type: 'textarea' },
]

/**
 * Open roles: every open job as a card, with location, licence and type filters. `header`
 * replaces the heading fields with the site's own section header (as the FAQ section).
 */
export const jobListingsBlock = ({ header = defaultHeader }: { header?: Field[] } = {}): Block => ({
  slug: 'jobListings',
  interfaceName: 'JobListingsBlock',
  labels: { singular: 'Open roles', plural: 'Open roles' },
  fields: [
    ...header,
    {
      name: 'showFilters',
      type: 'checkbox',
      label: 'Show filters',
      defaultValue: true,
      admin: {
        description:
          'Lists every open job in Careers → Jobs. The location, licence and employment type filters each appear only when the open jobs differ on it.',
      },
    },
    {
      name: 'applyLabel',
      type: 'text',
      required: true,
      defaultValue: 'Apply for this role',
    },
    {
      name: 'emptyMessage',
      type: 'textarea',
      label: 'Message when there are no open roles',
      admin: { rows: 2 },
      defaultValue:
        'There are no open roles right now, but we are always glad to hear from people. Send a general application below.',
    },
    {
      name: 'anchor',
      type: 'text',
      label: 'Anchor ID',
      defaultValue: 'roles',
      admin: { description: 'Buttons linking to "#roles" scroll here.' },
    },
  ],
})

/** Application form: a choice of the open roles or a general application, beside an intro. */
export const applicationSectionBlock = ({
  header = defaultHeader.filter((f) => 'name' in f && f.name !== 'description'),
}: { header?: Field[] } = {}): Block => ({
  slug: 'applicationSection',
  interfaceName: 'ApplicationSectionBlock',
  labels: { singular: 'Application form section', plural: 'Application form sections' },
  fields: [
    ...header,
    {
      name: 'intro',
      type: 'textarea',
      admin: {
        rows: 3,
        description:
          'The form’s own wording (privacy note, button, thank-you message) is in Site settings → Careers. Applications arrive in Careers → Applications.',
      },
    },
    {
      name: 'anchor',
      type: 'text',
      label: 'Anchor ID',
      defaultValue: 'apply',
      admin: { description: 'Buttons linking to "#apply" scroll here.' },
    },
  ],
})
