import type { GlobalConfig } from 'payload'

// The introduction and key facts in /llms.txt (src/core.content.ts → extraLlmsSections). The title,
// the one-line summary and the list of pages come from Site settings and the pages themselves.
export const LlmsIntro: GlobalConfig = {
  slug: 'llms-intro',
  label: 'llms.txt introduction',
  access: { read: () => true },
  admin: {
    description:
      'Plain text for AI assistants, at /llms.txt. Shown after the list of pages, under these headings.',
  },
  fields: [
    { name: 'introHeading', type: 'text', required: true, defaultValue: 'About' },
    {
      name: 'introduction',
      type: 'textarea',
      admin: { rows: 6, description: 'Separate paragraphs with a blank line.' },
    },
    { name: 'keyFactsHeading', type: 'text', required: true, defaultValue: 'Key facts' },
    {
      name: 'keyFacts',
      type: 'array',
      admin: { initCollapsed: true },
      fields: [{ name: 'fact', type: 'text', required: true }],
    },
  ],
}
