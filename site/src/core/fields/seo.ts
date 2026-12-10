import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'
import type { CheckboxField, Tab } from 'payload'

/** In each SEO tab: keeps a page out of search results and the sitemap. */
export const noindexField: CheckboxField = {
  name: 'noindex',
  type: 'checkbox',
  admin: {
    description:
      'Adds a noindex tag and leaves the page out of the sitemap. The page still works for anyone with the link.',
  },
  defaultValue: false,
  label: 'Hide from search engines',
}

/**
 * The SEO tab on every collection with public pages: search title and
 * description, share image, a preview, and "Hide from search engines". Anything left empty falls
 * back to the item's own title, text and image, then to Site settings → SEO (src/core/seo/meta.ts).
 */
export const seoTab: Tab = {
  name: 'meta',
  label: 'SEO',
  description:
    'Optional. Leave a field empty to use the item’s own title, text and image, then the defaults in Site settings → SEO.',
  fields: [
    OverviewField({
      descriptionPath: 'meta.description',
      imagePath: 'meta.image',
      titlePath: 'meta.title',
    }),
    MetaTitleField({ hasGenerateFn: true }),
    MetaImageField({ relationTo: 'media' }),
    MetaDescriptionField({}),
    PreviewField({
      descriptionPath: 'meta.description',
      hasGenerateFn: true,
      titlePath: 'meta.title',
    }),
    noindexField,
  ],
}
