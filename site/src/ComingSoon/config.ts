import type { Field, GlobalConfig } from 'payload'

import { comingSoonSwitchField } from '@/core/coming-soon/field'
import { revalidateGlobal } from '@/core/hooks'
import { site } from '@/site.config'

const text = (name: string, defaultValue: string, description?: string): Field => ({
  name,
  type: 'text',
  admin: { description },
  defaultValue,
  required: true,
})

// The launch switch (the core's) and the wording of the page every public address shows while it
// is on. The phone number and email come from Site settings → Company (the main contact card).
// The defaults work on a fresh install; Phase 0 replaces them with the client's wording.
export const ComingSoon: GlobalConfig = {
  slug: 'coming-soon',
  access: {
    read: () => true,
  },
  fields: [
    comingSoonSwitchField,
    text('eyebrow', 'Free bulk image compressor'),
    text('title', site.name.toUpperCase()),
    text('tagline', 'Website coming soon.'),
    {
      name: 'lead',
      type: 'textarea',
      defaultValue: site.description,
      required: true,
    },
    {
      type: 'row',
      fields: [
        { ...text('callLabel', 'Call'), admin: { width: '50%' } } as Field,
        { ...text('emailLabel', 'Email'), admin: { width: '50%' } } as Field,
      ],
    },
    text(
      'footer',
      site.countryName,
      'After the company name at the bottom of the page.',
    ),
    text('privacyLabel', 'Privacy policy', 'The footer link that opens the privacy policy.'),
  ],
  hooks: {
    afterChange: [revalidateGlobal('coming-soon')],
  },
}
