import { siteEditor } from '@/core/editor'

/**
 * The editor every rich text field uses (src/core/editor.ts): headings, lists, quotes, rules,
 * images, alignment and text styles. Internal links can point at these collections.
 */
export const defaultLexical = siteEditor({ linkCollections: ['pages'] })
