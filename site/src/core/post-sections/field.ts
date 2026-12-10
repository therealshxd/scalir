import type { BlocksField, GroupField } from 'payload'

import { postSectionBlocks, type PostSectionOptions } from './blocks'

/**
 * A post's `sections`: the article itself, built from the core's sections in any order. A site's
 * Posts collection puts it after the picture and excerpt. No config imports.
 */
export const postSectionsField = (options: PostSectionOptions = {}): BlocksField => ({
  name: 'sections',
  type: 'blocks',
  label: 'The article',
  labels: { singular: 'Section', plural: 'Sections' },
  blocks: postSectionBlocks(options),
  minRows: 1,
  required: true,
  admin: {
    initCollapsed: false,
    description:
      'The article, section by section. Most of it is usually Text; add tables, pictures, calls to action and the rest where they help. Drag to reorder.',
  },
})

/**
 * The few words post sections draw that aren't in a post: a site puts this in its Site settings
 * (with the blog's other words) and passes it to PostSections as `words`.
 */
export const postSectionWordsField: GroupField = {
  name: 'postSectionWords',
  type: 'group',
  label: 'Words in posts',
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'contents',
          type: 'text',
          defaultValue: 'In this article',
          admin: {
            width: '50%',
            description: 'Above the contents list (a post with three chapters or more).',
          },
        },
        {
          name: 'compare',
          type: 'text',
          defaultValue: 'Slide to compare before and after',
          admin: {
            width: '50%',
            description: 'Read out by screen readers on a before and after slider.',
          },
        },
      ],
    },
  ],
}
