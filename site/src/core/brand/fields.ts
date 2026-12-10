import type { CollectionSlug, Field, FilterOptions, Tab, TextFieldSingleValidation } from 'payload'

import { cleanHex, contrastProblems } from './colour'
import {
  HEADING_WEIGHTS,
  isFontKey,
  optionsOf,
  TEXTURE_MAX,
} from './library'

// The brand fields, defined once and edited in two places: Site settings → Brand on a site
// (`brandTab()`), and a group on anything else that carries its own brand (a shad.agency preview:
// `brandGroup()`). ./css.ts turns what they hold into the page's CSS variables. Like the email
// design's colours, but the palette itself is edited here: up to 4 colours, everything else worked
// out from them.

const ADMIN = '@/core/brand/admin'

type Options = {
  /** The voice group (three adjectives and a note, for whoever writes the copy; never shown) */
  voice?: boolean
  /** Limits what the logo, favicon and mark can pick, e.g. to one preview's own media */
  uploadFilter?: FilterOptions
  /** The media collection the uploads come from (default `media`) */
  media?: string
}

const COLOUR_KEYS = ['primary', 'dark', 'light'] as const

/** The three required colours: all or none, so a half-filled brand can't be saved. */
const colourValidate =
  (key: string): TextFieldSingleValidation =>
  (value, { siblingData }) => {
    const sibling = (siblingData ?? {}) as Record<string, unknown>
    if (value && !cleanHex(value)) return 'Use a 6-digit hex colour, such as #c2410c.'
    const required = (COLOUR_KEYS as readonly string[]).includes(key)
    const anySet = COLOUR_KEYS.some((k) => sibling[k])
    if (required && !value && anySet) return 'Primary, Dark and Light go together: fill in all three.'
    // The contrast check runs once, on Primary, with all four colours to hand
    if (key === 'primary' && value) {
      const problems = contrastProblems(sibling as Parameters<typeof contrastProblems>[0])
      if (problems.length) return problems.join(' ')
    }
    return true
  }

/** A font from the library or Google's catalogue (./googleFonts.ts), or none. */
const fontValidate: TextFieldSingleValidation = (value) =>
  !value || isFontKey(value) ? true : 'Choose a font from the list.'

const colour = (name: string, label: string, description: string): Field => ({
  name,
  type: 'text',
  label,
  validate: colourValidate(name),
  admin: {
    width: '25%',
    placeholder: '#000000',
    description,
    components: { afterInput: [`${ADMIN}/ColourPicker#ColourPicker`] },
  },
})

const upload = (name: string, label: string, options: Options, description?: string): Field => ({
  name,
  type: 'upload',
  label,
  relationTo: (options.media ?? 'media') as CollectionSlug,
  ...(options.uploadFilter && { filterOptions: options.uploadFilter }),
  admin: { width: '25%', ...(description && { description }) },
})

/** The brand's fields, in the order the admin shows them. */
export const brandFields = (options: Options = {}): Field[] => [
  {
    name: 'colours',
    type: 'group',
    label: 'Colours',
    admin: {
      description:
        'Up to 4 colours. Everything else (tinted sections, borders, secondary text, the text on buttons) is worked out from them, and saving checks every pair is easy to read.',
    },
    fields: [
      {
        type: 'row',
        fields: [
          colour('primary', 'Primary', 'Buttons, links and highlights.'),
          colour('accent', 'Accent', 'Optional: eyebrows, icons, the texture. Empty: Primary.'),
          colour('dark', 'Dark', 'Text, dark sections, the footer.'),
          colour('light', 'Light', 'The page, and text on dark sections.'),
        ],
      },
      {
        name: 'pageBackground',
        type: 'radio',
        label: 'Page background',
        defaultValue: 'light',
        options: optionsOf('pageBackground'),
        admin: { layout: 'horizontal' },
      },
      {
        name: 'check',
        type: 'ui',
        admin: { components: { Field: `${ADMIN}/ContrastCheck#ContrastCheck` } },
      },
    ],
  },
  {
    name: 'fonts',
    type: 'group',
    label: 'Fonts',
    admin: {
      description:
        'Any of the 13 library fonts or any Google font (served from this site, never from Google). Start from a pairing to fill in both, then change either on its own.',
    },
    fields: [
      {
        name: 'pairing',
        type: 'ui',
        admin: { components: { Field: `${ADMIN}/PairingPicker#PairingPicker` } },
      },
      {
        type: 'row',
        fields: [
          {
            name: 'heading',
            type: 'text',
            label: 'Heading font',
            validate: fontValidate,
            admin: {
              width: '50%',
              components: { Field: `${ADMIN}/FontPicker#FontPicker` },
            },
          },
          {
            name: 'body',
            type: 'text',
            label: 'Body font',
            validate: fontValidate,
            admin: {
              width: '50%',
              components: { Field: `${ADMIN}/FontPicker#FontPicker` },
            },
          },
        ],
      },
      {
        type: 'row',
        fields: [
          {
            name: 'headingWeight',
            type: 'select',
            label: 'Heading weight',
            defaultValue: '700',
            options: HEADING_WEIGHTS.map((w) => ({ label: String(w), value: String(w) })),
            admin: {
              width: '50%',
              description: 'Fonts with fewer weights use the nearest one they have.',
            },
          },
          {
            name: 'headingCase',
            type: 'radio',
            label: 'Heading case',
            defaultValue: 'normal',
            options: optionsOf('headingCase'),
            admin: { width: '50%', layout: 'horizontal' },
          },
        ],
      },
    ],
  },
  {
    name: 'shape',
    type: 'group',
    label: 'Shape',
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'corners',
            type: 'radio',
            label: 'Corners',
            defaultValue: 'soft',
            options: optionsOf('corners'),
            admin: { width: '33%', layout: 'horizontal' },
          },
          {
            name: 'buttons',
            type: 'radio',
            label: 'Buttons',
            defaultValue: 'solid',
            options: optionsOf('buttons'),
            admin: { width: '33%', layout: 'horizontal' },
          },
          {
            name: 'dividers',
            type: 'radio',
            label: 'Section edges',
            defaultValue: 'straight',
            options: optionsOf('dividers'),
            admin: { width: '33%', layout: 'horizontal' },
          },
        ],
      },
    ],
  },
  {
    name: 'texture',
    type: 'group',
    label: 'Texture',
    admin: { description: 'Drawn in Accent behind the hero and featured sections.' },
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'pattern',
            type: 'select',
            label: 'Pattern',
            defaultValue: 'none',
            options: optionsOf('texture'),
            admin: {
              width: '50%',
              components: { afterInput: [`${ADMIN}/TexturePicker#TexturePicker`] },
            },
          },
          {
            name: 'strength',
            type: 'number',
            label: 'Strength',
            defaultValue: 0.06,
            min: 0,
            max: TEXTURE_MAX,
            admin: { width: '50%', step: 0.01, description: `0 to ${TEXTURE_MAX}: how strongly it shows.` },
          },
        ],
      },
    ],
  },
  {
    name: 'photos',
    type: 'radio',
    label: 'Photos',
    defaultValue: 'natural',
    options: optionsOf('photos'),
    admin: { layout: 'horizontal' },
  },
  {
    type: 'row',
    fields: [
      upload('logo', 'Logo', options),
      upload('logoOnDark', 'Logo on dark', options, 'For dark sections and the footer.'),
      upload('favicon', 'Favicon', options, 'Square, at least 512 pixels.'),
      upload('mark', 'Mark', options, 'A symbol from the logo, used as decoration.'),
    ],
  },
  ...(options.voice
    ? [
        {
          name: 'voice',
          type: 'group',
          label: 'Voice',
          admin: { description: 'For whoever writes the copy. Never shown on the page.' },
          fields: [
            {
              name: 'adjectives',
              type: 'text',
              hasMany: true,
              maxRows: 3,
              label: 'Three words',
            },
            { name: 'note', type: 'textarea', label: 'Note' },
          ],
        } satisfies Field,
      ]
    : []),
]

/** Brand as a group on a collection, e.g. `brandGroup({ voice: true })` on a preview. */
export const brandGroup = (options: Options & { name?: string } = {}): Field => ({
  name: options.name ?? 'brand',
  type: 'group',
  label: 'Brand',
  fields: brandFields(options),
})

/**
 * Site settings → Brand. Empty, the site draws exactly as before (its brand-tokens.css); once
 * Primary, Dark and Light are filled in, they and everything else here win, on the next page view.
 */
export const brandTab = (options: Options = {}): Tab => ({
  name: 'brand',
  label: 'Brand',
  description:
    'The site’s colours, fonts and shapes. Leave the colours empty to keep the design’s own; fill in Primary, Dark and Light and the site takes this brand on its next page view.',
  fields: brandFields(options),
})
