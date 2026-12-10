import type { GlobalConfig } from 'payload'

import { adminOnly } from '@/core/access'
import { revalidateGlobal } from '@/core/hooks'
import { companyTab, coreTabs } from '@/core/settings/tabs'
import { iconField } from '@/fields/icon'

// Site settings: Company first, then the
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
        ...coreTabs(),
      ],
    },
  ],
  hooks: {
    afterChange: [revalidateGlobal('site-settings')],
  },
}
