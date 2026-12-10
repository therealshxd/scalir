import type { Plugin } from 'payload'

import { duplicatePlugin } from '@/core/duplicate/plugin'
import { corePlugins } from '@/core/plugins'

export const plugins: Plugin[] = [
  // Redirects, SEO and the form builder, set up the same on every site. Enquiry forms take text,
  // email, select, textarea, checkbox and message fields (src/core/forms/FormView.tsx)
  ...corePlugins({
    formFields: {
      checkbox: true,
      country: false,
      date: false,
      number: false,
      payment: false,
      radio: false,
      state: false,
    },
  }),
  // Duplicate on the collections in site.duplicate, Payload's own duplicate off on the rest:
  // last, once every collection is there (src/core/duplicate)
  duplicatePlugin(),
]
