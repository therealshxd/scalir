import type { CollectionSlug, TextFieldSingleValidation } from 'payload'
import {
  AlignFeature,
  BlockquoteFeature,
  BoldFeature,
  EXPERIMENTAL_TableFeature,
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  IndentFeature,
  InlineCodeFeature,
  InlineToolbarFeature,
  ItalicFeature,
  LinkFeature,
  OrderedListFeature,
  ParagraphFeature,
  lexicalEditor,
  StrikethroughFeature,
  SubscriptFeature,
  SuperscriptFeature,
  UnderlineFeature,
  UnorderedListFeature,
  UploadFeature,
  type LinkFields,
} from '@payloadcms/richtext-lexical'

/**
 * The editor every rich text field uses, set as the Payload config's `editor` (each site's
 * `src/fields/defaultLexical.ts`): headings, lists, quotes, rules, tables, images, alignment and text
 * styles, all in the / menu and both toolbars. Fields add to it with `rootFeatures`, or take some
 * away with `lexicalWithout`. Content pasted in keeps only the types listed here, and a stored node
 * whose feature is missing breaks the field in the admin (Lexical error #17), so every field gets
 * the lot. Headings start at h2, as the page title is the h1.
 *
 * Everything drawn from it needs a converter for each type: the site's RichText (images through
 * `uploadConverter` in ./richText.tsx), feeds, and form emails (the form builder's has none for
 * images, rules, alignment or indent: `emailEditor`). After changing features, run
 * `pnpm generate:importmap` and open the editor in the admin: a feature missing from the import map
 * renders on the site but breaks the admin editor.
 */
export const siteEditor = ({ linkCollections }: { linkCollections: CollectionSlug[] }) =>
  lexicalEditor({
    features: [
      ParagraphFeature(),
      HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
      BoldFeature(),
      ItalicFeature(),
      UnderlineFeature(),
      StrikethroughFeature(),
      SubscriptFeature(),
      SuperscriptFeature(),
      InlineCodeFeature(),
      AlignFeature(),
      IndentFeature(),
      UnorderedListFeature(),
      OrderedListFeature(),
      BlockquoteFeature(),
      HorizontalRuleFeature(),
      // Tables (a post's comparison table): drawn by the core's tableConverters (./richText.tsx).
      // Payload still calls the feature experimental; it's the only table it has
      EXPERIMENTAL_TableFeature(),
      UploadFeature({ enabledCollections: ['media'] }),
      FixedToolbarFeature(),
      InlineToolbarFeature(),
      LinkFeature({
        enabledCollections: linkCollections,
        fields: ({ defaultFields }) => [
          ...defaultFields.filter((field) => !('name' in field && field.name === 'url')),
          {
            name: 'url',
            type: 'text',
            admin: {
              condition: (_data, siblingData) => siblingData?.linkType !== 'internal',
            },
            label: ({ t }) => t('fields:enterURL'),
            required: true,
            validate: ((value, options) => {
              // An internal link has no address of its own
              if ((options?.siblingData as LinkFields)?.linkType === 'internal') return true
              return value ? true : 'URL is required'
            }) as TextFieldSingleValidation,
          },
        ],
      }),
    ],
  })

/** The keys of the features above, for `lexicalWithout`. */
export type EditorFeatureKey =
  | 'paragraph'
  | 'heading'
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strikethrough'
  | 'subscript'
  | 'superscript'
  | 'inlineCode'
  | 'align'
  | 'indent'
  | 'unorderedList'
  | 'orderedList'
  | 'blockquote'
  | 'horizontalRule'
  | 'experimental_table'
  | 'upload'
  | 'toolbarFixed'
  | 'toolbarInline'
  | 'link'

/**
 * The site's editor without the features `keys` names, for text drawn somewhere that can't show
 * them. A key that matches no feature (a typo, or one Payload renamed) stops the config loading,
 * rather than leaving the feature in.
 */
export const lexicalWithout = (...keys: EditorFeatureKey[]) =>
  lexicalEditor({
    features: ({ rootFeatures }) => {
      const unknown = keys.filter((key) => !rootFeatures.some((feature) => feature.key === key))
      if (unknown.length) {
        throw new Error(`lexicalWithout: the editor has no feature called ${unknown.join(', ')}`)
      }
      return rootFeatures.filter((feature) => !keys.includes(feature.key as EditorFeatureKey))
    },
  })

/**
 * Text written into an email (a form email's message): the form builder's emails can't draw
 * images, rules, tables, alignment or indent, and print "unknown node" for them.
 */
export const emailEditor = lexicalWithout(
  'upload',
  'horizontalRule',
  'experimental_table',
  'align',
  'indent',
)
