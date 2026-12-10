import type { GlobalConfig } from 'payload'

import { postSectionWordsField } from '@/core/post-sections/field'
import { adminOnly } from '@/core/access'
import { revalidateGlobal } from '@/core/hooks'
import { companyTab, coreTabs } from '@/core/settings/tabs'
import { iconField } from '@/fields/icon'
import { link } from '@/fields/link'

// Site settings: Company first, then this site's own tabs (content switches and careers), then the
// tabs every Shad Digital site has (mailing list, forms, spam protection, SEO, analytics, cookie
// consent: src/core/settings/tabs.ts). Sending email is the Email global.
export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Site settings',
  access: {
    // Admin only over the API (the site reads it on the server)
    read: adminOnly,
    update: adminOnly,
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        companyTab({
          contactFields: [iconField()],
          fields: [
            {
              name: 'logo',
              type: 'upload',
              relationTo: 'media',
              admin: { description: 'Used in the header and footer.' },
            },
          ],
        }),
        {
          label: 'Content',
          fields: [
            {
              name: 'showCaseStudies',
              type: 'checkbox',
              label: 'Show case studies',
              defaultValue: true,
              admin: {
                description:
                  'Untick to hide every case study section on the site at once (cards and service page features).',
              },
            },
            {
              name: 'blog',
              type: 'group',
              label: 'Blog page',
              fields: [
                { name: 'eyebrow', type: 'text' },
                { name: 'title', type: 'textarea', admin: { rows: 2 } },
                { name: 'lead', type: 'textarea', admin: { rows: 2 } },
                postSectionWordsField,
              ],
            },
            {
              name: 'postCta',
              type: 'group',
              label: 'Call to action under each post',
              fields: [
                { name: 'heading', type: 'text' },
                { name: 'text', type: 'text' },
                link({ appearances: ['brand', 'heroOutline'] }),
              ],
            },
          ],
        },
        ...coreTabs(),
      ],
    },
  ],
  hooks: {
    afterChange: [revalidateGlobal('site-settings')],
  },
}
