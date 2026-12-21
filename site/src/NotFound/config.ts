import type { GlobalConfig } from 'payload'

import { revalidateGlobal } from '@/core/hooks'

// The words on the 404 page (src/app/(frontend)/not-found.tsx). The defaults work on a fresh install.
export const NotFound: GlobalConfig = {
  slug: 'not-found',
  label: 'Page not found',
  access: { read: () => true },
  admin: { description: 'The page visitors see when an address does not exist.' },
  fields: [
    { name: 'heading', type: 'text', required: true, defaultValue: 'Page not found' },
    {
      name: 'text',
      type: 'textarea',
      required: true,
      defaultValue: 'It may have moved, or the link may be wrong.',
    },
    { name: 'homeLabel', type: 'text', required: true, defaultValue: 'Back to the home page' },
  ],
  hooks: { afterChange: [revalidateGlobal('not-found')] },
}
