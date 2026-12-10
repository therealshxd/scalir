import type { Block, Field, TextField } from 'payload'

// The sections a newsletter is built from, drawn in the email design by ./render.ts: the core's
// below, then each site's own (src/core.newsletters.ts: events, services, products). Each starts
// with "Include in this newsletter", so a section can stay in the draft and be left out of a send.

const include: Field = {
  name: 'include',
  type: 'checkbox',
  admin: { description: 'Untick to keep this section in the draft but leave it out of the email.' },
  defaultValue: true,
  label: 'Include in this newsletter',
}

/** A section's heading, above its cards. */
export const sectionHeading: Field = { name: 'heading', type: 'text' }

/**
 * A button: its words and where it goes, a full address or one on this site (e.g. /events). Left
 * empty, there's no button.
 */
export const buttonFields = (prefix = 'button'): Field => ({
  type: 'row',
  fields: [
    {
      name: `${prefix}Label`,
      type: 'text',
      admin: { description: 'Optional: leave empty for no button.', width: '40%' },
      label: 'Button',
    },
    {
      name: `${prefix}Url`,
      type: 'text',
      admin: { description: 'e.g. https://… or /events', width: '60%' },
      label: 'Goes to',
    },
  ],
})

/** The words on each card's button in a list section, e.g. "Read more". */
export const cardButtonField = (defaultValue: string): TextField => ({
  name: 'cardButton',
  type: 'text',
  admin: { description: 'On each card’s button.' },
  defaultValue,
  label: 'Button on each card',
  required: true,
})

/** A newsletter section: "Include" first, then its fields. */
export const newsletterSection = (slug: string, singular: string, fields: Field[]): Block => ({
  slug,
  fields: [include, ...fields],
  interfaceName: `Newsletter${slug.charAt(0).toUpperCase()}${slug.slice(1)}Section`,
  labels: { plural: singular, singular },
})

export const coreNewsletterSections: Block[] = [
  newsletterSection('text', 'Heading and text', [
    {
      name: 'text',
      type: 'richText',
      admin: {
        description:
          'Headings, lists, links and quotes from the / menu. {firstName} becomes each person’s first name.',
      },
      required: true,
    },
  ]),
  newsletterSection('textImage', 'Text and image', [
    { name: 'image', type: 'upload', relationTo: 'media', required: true },
    {
      name: 'imagePosition',
      type: 'radio',
      admin: { layout: 'horizontal' },
      defaultValue: 'above',
      options: [
        { label: 'Above the text', value: 'above' },
        { label: 'Left', value: 'left' },
        { label: 'Right', value: 'right' },
      ],
    },
    sectionHeading,
    { name: 'text', type: 'richText' },
    buttonFields(),
  ]),
  newsletterSection('image', 'Image', [
    { name: 'image', type: 'upload', relationTo: 'media', required: true },
    {
      name: 'url',
      type: 'text',
      admin: { description: 'Optional: where pressing the image goes, e.g. https://… or /events' },
      label: 'Link',
    },
  ]),
  newsletterSection('button', 'Button', [
    buttonFields(),
    {
      name: 'align',
      type: 'radio',
      admin: { layout: 'horizontal' },
      defaultValue: 'left',
      options: [
        { label: 'Left', value: 'left' },
        { label: 'Centre', value: 'center' },
      ],
    },
  ]),
  newsletterSection('divider', 'Divider', []),
  newsletterSection('spacer', 'Spacer', [
    {
      name: 'size',
      type: 'radio',
      admin: { layout: 'horizontal' },
      defaultValue: 'medium',
      options: [
        { label: 'Small', value: 'small' },
        { label: 'Medium', value: 'medium' },
        { label: 'Large', value: 'large' },
      ],
    },
  ]),
]
