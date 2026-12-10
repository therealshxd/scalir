import type { Field } from 'payload'

import { iconField } from '@/fields/icon'
import { linkGroup } from '@/fields/linkGroup'

const isType =
  (...types: string[]) =>
  (_: unknown, siblingData: { type?: string }) =>
    types.includes(siblingData?.type ?? '')

const asideIs =
  (...asides: string[]) =>
  (_: unknown, siblingData: { asideType?: string }) =>
    asides.includes(siblingData?.asideType ?? '')

// The two hero styles from the Lovable design: the homepage's photo hero with
// an optional quote form, and the inner pages' title hero with a side panel.
export const hero: Field = {
  name: 'hero',
  type: 'group',
  label: false,
  fields: [
    {
      name: 'type',
      type: 'select',
      defaultValue: 'page',
      required: true,
      options: [
        { label: 'None', value: 'none' },
        { label: 'Home (photo, quote form)', value: 'home' },
        { label: 'Page (title, side panel)', value: 'page' },
      ],
    },
    {
      name: 'media',
      type: 'upload',
      relationTo: 'media',
      label: 'Background photo',
      required: true,
      admin: { condition: isType('home') },
    },
    {
      type: 'row',
      admin: { condition: isType('home', 'page') },
      fields: [
        { name: 'eyebrow', type: 'text', admin: { width: '50%' } },
        iconField({
          admin: {
            width: '50%',
            condition: isType('page'),
            description: 'Optional, shown before the title.',
          },
        }),
      ],
    },
    {
      name: 'title',
      type: 'textarea',
      admin: { rows: 2, condition: isType('home', 'page'), description: 'Line breaks are kept.' },
    },
    {
      name: 'titleAccent',
      type: 'text',
      admin: {
        condition: isType('home'),
        description: 'Shown in gold straight after the title (the design’s “.”).',
      },
    },
    {
      name: 'tagline',
      type: 'textarea',
      admin: { rows: 2, condition: isType('home') },
    },
    {
      name: 'lead',
      type: 'textarea',
      label: 'Description',
      admin: { rows: 3, condition: isType('home', 'page') },
    },
    {
      name: 'secondLead',
      type: 'textarea',
      label: 'Second paragraph',
      admin: { rows: 3, condition: isType('page') },
    },
    linkGroup({
      appearances: ['brand', 'heroOutline', 'link'],
      overrides: { maxRows: 2, admin: { condition: isType('home', 'page') } },
    }),
    {
      name: 'locationLine',
      type: 'text',
      admin: {
        condition: isType('home'),
        description: 'Small line with a map pin under the buttons.',
      },
    },
    {
      name: 'formPanel',
      type: 'group',
      label: 'Quote form panel',
      admin: { condition: isType('home') },
      fields: [
        { name: 'enabled', type: 'checkbox', label: 'Show the quote form', defaultValue: true },
        { name: 'heading', type: 'text' },
        { name: 'intro', type: 'text' },
        { name: 'form', type: 'relationship', relationTo: 'forms' },
        { name: 'privacyNote', type: 'text' },
      ],
    },
    {
      name: 'asideType',
      type: 'select',
      label: 'Side panel',
      defaultValue: 'none',
      options: [
        { label: 'None', value: 'none' },
        { label: 'Big number', value: 'stat' },
        { label: 'Info card', value: 'info' },
        { label: 'Contact card (phone and address from Site settings)', value: 'contact' },
        { label: 'Image', value: 'image' },
      ],
      admin: { condition: isType('page') },
    },
    {
      name: 'stat',
      type: 'group',
      admin: { condition: (_, s) => s?.type === 'page' && s?.asideType === 'stat' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'number', type: 'text', admin: { width: '33%' } },
            { name: 'unit', type: 'text', admin: { width: '33%' } },
            { name: 'caption', type: 'text', admin: { width: '34%' } },
          ],
        },
      ],
    },
    {
      name: 'info',
      type: 'array',
      label: 'Info card rows',
      admin: {
        condition: (_, s) => s?.type === 'page' && asideIs('info', 'contact')(_, s),
        description: 'Contact card: the phone number shows under the first row’s heading.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'kicker', type: 'text', admin: { width: '50%' } },
            iconField({ admin: { width: '50%', description: 'Optional, before the text.' } }),
          ],
        },
        {
          name: 'text',
          type: 'textarea',
          admin: { rows: 3, description: 'Line breaks are kept.' },
        },
      ],
    },
    {
      name: 'asideImage',
      type: 'upload',
      relationTo: 'media',
      label: 'Side image',
      admin: { condition: (_, s) => s?.type === 'page' && s?.asideType === 'image' },
    },
  ],
}
