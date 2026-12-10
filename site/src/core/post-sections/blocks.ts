import type { Block, CollectionSlug, Field } from 'payload'

import { lexicalWithout } from '../editor'
import { videoSourceFields } from '../video/fields'
import { sectionLinkField } from './link'

// A post's sections (docs: the core README → Post sections): the editor builds a post from these
// in any order, like a page from its sections. Drawn by ./PostSections.tsx with `ps-*` classes,
// each kind with a sketch in the admin's picker (public/sections/<slug>.svg, drawn by
// scripts/post-section-sketches.mjs). No config imports: blocks load with the Payload config.

export type PostSectionOptions = {
  /**
   * The collections the Cards section picks from (e.g. services, case studies, posts). None
   * leaves the Cards section out
   */
  cardCollections?: CollectionSlug[]
  /**
   * The mailing list source a sign-up in a post is saved with (one of `site.mailingList.sources`,
   * e.g. 'blog'). None leaves the sign-up out of the Form section
   */
  signUpSource?: string
  /**
   * The site's own sections, after the core's (e.g. music's Gallery from the galleries module),
   * drawn by the site through PostSections' `overrides`
   */
  extra?: Block[]
}

/** The picker's headings, in the order an editor reaches for them */
export const POST_SECTION_GROUPS = {
  words: 'Words',
  pictures: 'Pictures and video',
  facts: 'Facts and figures',
  contact: 'Getting in touch',
} as const

// Best sizes for pictures, in pixels, said under each picture field (the article column is about
// 720px wide, so pictures are made twice that for sharp screens; the media library makes the
// smaller copies itself)
const SIZE = {
  text: 'Best 1600 × 900 pixels (landscape) or 1400 pixels wide at least. JPG or WebP, under 500 KB.',
  full: 'Best 1920 × 1080 pixels or 1920 pixels wide at least. JPG or WebP, under 700 KB.',
  side: 'Best 1200 × 900 pixels (4:3). JPG or WebP, under 400 KB.',
  column: 'Best 900 × 600 pixels (3:2), the same shape in each column. JPG or WebP, under 300 KB.',
  gallery:
    'Best 1600 × 1200 pixels (4:3), or 1600 pixels on the long side: the grid crops to squares, the full-screen view shows the whole picture.',
  compare:
    'Both pictures the same size and shape, best 1600 × 1000 pixels. JPG or WebP, under 500 KB each.',
  photo: 'A square photo, best 400 × 400 pixels.',
}

/** Small text: words, lists and links, no headings, pictures or tables */
const smallEditor = lexicalWithout(
  'heading',
  'upload',
  'experimental_table',
  'horizontalRule',
  'blockquote',
  'align',
  'indent',
  'inlineCode',
  'subscript',
  'superscript',
)

const thumbnail = (slug: string, name: string) => ({
  images: {
    thumbnail: { alt: `A sketch of the ${name} section’s layout`, url: `/sections/${slug}.svg` },
  },
})

const section = (
  slug: string,
  singular: string,
  plural: string,
  group: keyof typeof POST_SECTION_GROUPS,
  fields: Field[],
): Block => ({
  slug,
  interfaceName: `${slug.charAt(0).toUpperCase()}${slug.slice(1)}Block`,
  labels: { singular, plural },
  admin: { group: POST_SECTION_GROUPS[group], ...thumbnail(slug, singular) },
  fields,
})

const heading = (description = 'Optional.'): Field => ({
  name: 'heading',
  type: 'text',
  admin: { description },
})

const image = (
  name: string,
  size: string,
  { required = true, label, width }: { required?: boolean; label?: string; width?: string } = {},
): Field => ({
  name,
  type: 'upload',
  relationTo: 'media',
  required,
  label,
  filterOptions: { mimeType: { contains: 'image/' } },
  admin: { description: size, width },
})

// Words

const text = section('postText', 'Text', 'Text', 'words', [
  {
    name: 'content',
    type: 'richText',
    label: false,
    required: true,
    admin: {
      description:
        'Paragraphs, headings, lists, tables, quotes and pictures. Paste from Word or Google Docs and the formatting comes too; a picture pasted or dropped in asks for its alt text. Pictures here show at the column’s width: 1600 pixels wide is plenty.',
    },
  },
])

const chapter = section('postChapter', 'Chapter', 'Chapters', 'words', [
  {
    type: 'row',
    fields: [
      {
        name: 'label',
        type: 'text',
        admin: {
          width: '35%',
          description: 'Small words above the heading, after its number. Optional.',
        },
      },
      {
        name: 'heading',
        type: 'text',
        required: true,
        admin: {
          width: '65%',
          description: 'Three chapters or more add a contents list at the top of the post.',
        },
      },
    ],
  },
  {
    name: 'intro',
    type: 'textarea',
    admin: { rows: 2, description: 'Optional: a line or two under the heading.' },
  },
])

const keyLine = section('postKeyLine', 'Key line', 'Key lines', 'words', [
  {
    name: 'text',
    type: 'textarea',
    required: true,
    admin: { rows: 2, description: 'One sentence worth remembering, shown large.' },
  },
  { name: 'note', type: 'text', admin: { description: 'Optional: small words under it.' } },
])

const callout = section('postCallout', 'Callout box', 'Callout boxes', 'words', [
  {
    name: 'kind',
    type: 'radio',
    defaultValue: 'tip',
    required: true,
    options: [
      { label: 'Tip', value: 'tip' },
      { label: 'Note', value: 'note' },
      { label: 'Warning', value: 'warning' },
      { label: 'Important', value: 'important' },
    ],
    admin: { layout: 'horizontal', description: 'Each has its own colour and icon.' },
  },
  heading('Optional, e.g. A quick tip.'),
  { name: 'text', type: 'richText', editor: smallEditor, required: true },
])

const columns = section('postColumns', 'Columns', 'Columns', 'words', [
  heading(),
  {
    name: 'columns',
    type: 'array',
    minRows: 2,
    maxRows: 3,
    required: true,
    labels: { singular: 'Column', plural: 'Columns' },
    admin: {
      description: 'Two or three, side by side on a wide screen, one under another on a phone.',
    },
    fields: [
      image('image', `Optional. ${SIZE.column}`, { required: false, label: 'Picture' }),
      { name: 'heading', type: 'text' },
      { name: 'text', type: 'richText', editor: smallEditor },
    ],
  },
])

const checklist = section('postChecklist', 'Checklist', 'Checklists', 'words', [
  heading(),
  {
    name: 'lists',
    type: 'array',
    minRows: 1,
    maxRows: 2,
    required: true,
    labels: { singular: 'List', plural: 'Lists' },
    admin: { description: 'One list, or two side by side (pros and cons, do and don’t).' },
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'heading',
            type: 'text',
            admin: { width: '60%', description: 'Optional, e.g. Pros.' },
          },
          {
            name: 'mark',
            type: 'select',
            defaultValue: 'tick',
            required: true,
            options: [
              { label: 'Ticks', value: 'tick' },
              { label: 'Crosses', value: 'cross' },
              { label: 'Numbers', value: 'number' },
              { label: 'Dots', value: 'dot' },
            ],
            admin: { width: '40%' },
          },
        ],
      },
      {
        name: 'items',
        type: 'array',
        minRows: 1,
        required: true,
        labels: { singular: 'Item', plural: 'Items' },
        fields: [
          { name: 'title', type: 'text', required: true },
          {
            name: 'text',
            type: 'textarea',
            admin: { rows: 2, description: 'Optional: a line under it.' },
          },
        ],
      },
    ],
  },
])

const steps = section('postSteps', 'Steps', 'Steps', 'words', [
  heading('Optional, e.g. How to set it up.'),
  {
    name: 'style',
    type: 'radio',
    defaultValue: 'steps',
    options: [
      { label: 'Numbered steps', value: 'steps' },
      { label: 'Timeline', value: 'timeline' },
    ],
    admin: { layout: 'horizontal' },
  },
  {
    name: 'steps',
    type: 'array',
    minRows: 1,
    required: true,
    labels: { singular: 'Step', plural: 'Steps' },
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'when',
            type: 'text',
            admin: { width: '30%', description: 'Timeline only, e.g. Week one.' },
          },
          { name: 'title', type: 'text', required: true, admin: { width: '70%' } },
        ],
      },
      { name: 'text', type: 'textarea', admin: { rows: 2 } },
    ],
  },
])

const quote = section('postQuote', 'Quote', 'Quotes', 'words', [
  {
    name: 'quote',
    type: 'textarea',
    required: true,
    admin: {
      rows: 3,
      description:
        'Real words only, from someone who agreed to be quoted (or a published source). Never made up.',
    },
  },
  {
    type: 'row',
    fields: [
      { name: 'name', type: 'text', admin: { width: '50%' } },
      {
        name: 'role',
        type: 'text',
        admin: { width: '50%', description: 'e.g. Director, Acme Ltd' },
      },
    ],
  },
  image('photo', `Optional. ${SIZE.photo}`, { required: false }),
])

// Pictures and video

const picture = section('postPicture', 'Picture', 'Pictures', 'pictures', [
  image('image', `${SIZE.text} Across the article: ${SIZE.full}`),
  {
    name: 'width',
    type: 'radio',
    defaultValue: 'text',
    options: [
      { label: 'The text’s width', value: 'text' },
      { label: 'Across the article', value: 'full' },
    ],
    admin: { layout: 'horizontal' },
  },
  { name: 'caption', type: 'text' },
])

const pictureText = section(
  'postPictureText',
  'Picture and text',
  'Pictures and text',
  'pictures',
  [
    image('image', SIZE.side),
    {
      name: 'side',
      type: 'radio',
      defaultValue: 'left',
      options: [
        { label: 'Picture on the left', value: 'left' },
        { label: 'Picture on the right', value: 'right' },
      ],
      admin: { layout: 'horizontal' },
    },
    heading(),
    { name: 'text', type: 'richText', editor: smallEditor, required: true },
    sectionLinkField({ optional: true }),
  ],
)

const gallery = section('postGallery', 'Gallery', 'Galleries', 'pictures', [
  heading(),
  {
    name: 'columns',
    type: 'select',
    defaultValue: '3',
    required: true,
    options: [
      { label: 'Two across', value: '2' },
      { label: 'Three across', value: '3' },
      { label: 'Four across', value: '4' },
    ],
    admin: { description: 'On a phone, two across.' },
  },
  {
    name: 'images',
    type: 'array',
    minRows: 2,
    maxRows: 12,
    required: true,
    labels: { singular: 'Picture', plural: 'Pictures' },
    admin: { description: 'Two to twelve. Pressing one opens them full screen.' },
    fields: [
      {
        type: 'row',
        fields: [
          image('image', SIZE.gallery, { width: '50%' }),
          { name: 'caption', type: 'text', admin: { width: '50%' } },
        ],
      },
    ],
  },
])

const beforeAfter = section(
  'postBeforeAfter',
  'Before and after',
  'Before and afters',
  'pictures',
  [
    {
      type: 'row',
      fields: [
        image('before', SIZE.compare, { width: '50%' }),
        image('after', 'The same size and shape as the first.', { width: '50%' }),
      ],
    },
    {
      name: 'display',
      type: 'radio',
      defaultValue: 'slider',
      options: [
        { label: 'A slider', value: 'slider' },
        { label: 'Side by side', value: 'side' },
      ],
      admin: { layout: 'horizontal' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'beforeLabel',
          type: 'text',
          defaultValue: 'Before',
          required: true,
          admin: { width: '50%' },
        },
        {
          name: 'afterLabel',
          type: 'text',
          defaultValue: 'After',
          required: true,
          admin: { width: '50%' },
        },
      ],
    },
    { name: 'caption', type: 'text' },
  ],
)

const video = section('postVideo', 'Video', 'Videos', 'pictures', [
  ...videoSourceFields,
  {
    name: 'title',
    type: 'text',
    required: true,
    admin: { description: 'What the video is, read out by screen readers and shown on its cover.' },
  },
  { name: 'caption', type: 'text' },
])

// Facts and figures

/** A table as rows of cells; checked here as well as in the admin's grid */
const checkTable = (value: unknown) => {
  if (!Array.isArray(value) || !value.length) return 'Add at least one row.'
  if (value.length > 200) return 'Up to 200 rows.'
  for (const row of value) {
    if (!Array.isArray(row) || row.some((cell) => typeof cell !== 'string'))
      return 'The table couldn’t be read.'
    if (row.length > 12) return 'Up to 12 columns.'
  }
  return value.some((row: string[]) => row.some((cell) => cell.trim())) || 'The table is empty.'
}

const table = section('postTable', 'Table', 'Tables', 'facts', [
  heading(),
  {
    name: 'table',
    type: 'json',
    required: true,
    defaultValue: [
      ['', '', ''],
      ['', '', ''],
      ['', '', ''],
    ],
    validate: checkTable as never,
    admin: {
      components: { Field: '@/core/post-sections/admin/TableEditor#TableEditor' },
      description:
        'Type in the cells, or copy a table from Excel, Word or Google Sheets and paste it into any cell.',
    },
  },
  {
    type: 'row',
    fields: [
      {
        name: 'headerRow',
        type: 'checkbox',
        label: 'The first row is headings',
        defaultValue: true,
        admin: { width: '33%' },
      },
      {
        name: 'headerColumn',
        type: 'checkbox',
        label: 'The first column is headings',
        admin: { width: '33%' },
      },
      {
        name: 'highlight',
        type: 'number',
        label: 'Highlight a column',
        min: 1,
        max: 12,
        admin: { width: '34%', description: 'Optional: its number, from the left (1, 2, 3…).' },
      },
    ],
  },
  {
    name: 'caption',
    type: 'text',
    admin: { description: 'Optional: under the table, e.g. where the figures come from.' },
  },
])

const numbers = section('postNumbers', 'Numbers', 'Numbers', 'facts', [
  heading(),
  {
    name: 'figures',
    type: 'array',
    minRows: 1,
    maxRows: 4,
    required: true,
    labels: { singular: 'Figure', plural: 'Figures' },
    admin: {
      description:
        'One to four. Real, measured figures only, with where they come from in the note.',
    },
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'value',
            type: 'text',
            required: true,
            admin: { width: '30%', description: 'e.g. 42%, £1,200, 3×' },
          },
          {
            name: 'label',
            type: 'text',
            required: true,
            admin: { width: '70%', description: 'What it measures.' },
          },
        ],
      },
      { name: 'note', type: 'text', admin: { description: 'Optional, e.g. the source.' } },
    ],
  },
])

// Getting in touch

const cta = section('postCta', 'Call to action', 'Calls to action', 'contact', [
  {
    name: 'style',
    type: 'radio',
    defaultValue: 'band',
    options: [
      { label: 'Brand colour', value: 'band' },
      { label: 'Light card', value: 'card' },
      { label: 'Dark', value: 'dark' },
    ],
    admin: { layout: 'horizontal' },
  },
  { name: 'heading', type: 'text', required: true },
  { name: 'text', type: 'textarea', admin: { rows: 2 } },
  sectionLinkField(),
  sectionLinkField({ name: 'secondLink', label: 'Second button', optional: true }),
])

const cards = (collections: CollectionSlug[]) =>
  section('postCards', 'Cards', 'Cards', 'contact', [
    heading('Optional, e.g. Related services.'),
    {
      name: 'items',
      type: 'relationship',
      relationTo: collections,
      hasMany: true,
      minRows: 1,
      maxRows: 3,
      required: true,
      label: 'Pages',
      admin: { description: 'One to three, each shown as a card with its picture and summary.' },
    },
  ])

const faqs = section('postFaqs', 'Questions and answers', 'Questions and answers', 'contact', [
  heading('Optional, e.g. Questions people ask.'),
  {
    name: 'questions',
    type: 'array',
    minRows: 1,
    required: true,
    labels: { singular: 'Question', plural: 'Questions' },
    admin: {
      description: 'Marked up for Google and AI answers. Use each question on one post only.',
    },
    fields: [
      { name: 'question', type: 'text', required: true },
      { name: 'answer', type: 'richText', editor: smallEditor, required: true },
    ],
  },
])

const form = (signUp: boolean) =>
  section('postForm', 'Form', 'Forms', 'contact', [
    ...(signUp
      ? [
          {
            name: 'kind',
            type: 'radio',
            defaultValue: 'form',
            options: [
              { label: 'A form from Forms', value: 'form' },
              { label: 'Mailing list sign-up', value: 'signUp' },
            ],
            admin: { layout: 'horizontal' },
          } as Field,
        ]
      : []),
    heading(),
    { name: 'text', type: 'textarea', admin: { rows: 2 } },
    ...(signUp
      ? [
          {
            name: 'button',
            type: 'text',
            defaultValue: 'Sign up',
            label: 'Words on the button',
            admin: { condition: (_, s) => s?.kind === 'signUp' },
          } as Field,
        ]
      : []),
    {
      name: 'form',
      type: 'relationship',
      relationTo: 'forms' as CollectionSlug,
      admin: { condition: (_, s) => s?.kind !== 'signUp' },
      validate: ((value: unknown, { siblingData }: { siblingData: { kind?: string } }) =>
        siblingData?.kind === 'signUp' || Boolean(value) || 'Choose a form.') as never,
    },
  ])

/** Every post section, in the picker's order */
export const postSectionBlocks = ({
  cardCollections,
  signUpSource,
  extra = [],
}: PostSectionOptions = {}): Block[] => [
  text,
  chapter,
  keyLine,
  callout,
  columns,
  checklist,
  steps,
  quote,
  picture,
  pictureText,
  gallery,
  beforeAfter,
  video,
  table,
  numbers,
  cta,
  ...(cardCollections?.length ? [cards(cardCollections)] : []),
  faqs,
  form(Boolean(signUpSource)),
  ...extra,
]
