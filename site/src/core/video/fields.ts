import type { ArrayField, Field } from 'payload'

const isUpload = (_: unknown, siblingData: { source?: string }) => siblingData?.source === 'upload'
const isYoutube = (_: unknown, siblingData: { source?: string }) => siblingData?.source !== 'upload'

/**
 * One video: a YouTube link (youtube-nocookie.com, loaded only on play) or a file
 * uploaded to Media (for a client with no YouTube channel yet); switching one over is a change of
 * source.
 */
export const videoSourceFields: Field[] = [
  {
    name: 'source',
    type: 'radio',
    admin: { layout: 'horizontal' },
    defaultValue: 'youtube',
    options: [
      { label: 'YouTube link', value: 'youtube' },
      { label: 'Uploaded video', value: 'upload' },
    ],
    required: true,
  },
  {
    name: 'url',
    type: 'text',
    admin: {
      condition: isYoutube,
      description: 'e.g. https://www.youtube.com/watch?v=… or https://youtu.be/…',
    },
    label: 'YouTube link',
    validate: (value: unknown, { siblingData }: { siblingData: unknown }) =>
      (siblingData as { source?: string })?.source === 'upload' ||
      /^https:\/\/(www\.|m\.)?(youtube\.com\/(watch\?v=|shorts\/|live\/)|youtu\.be\/)[\w-]{6,}/.test(
        String(value ?? ''),
      ) ||
      'Paste a YouTube video link.',
  },
  {
    type: 'row',
    admin: { condition: isUpload },
    fields: [
      {
        name: 'file',
        type: 'upload',
        admin: {
          description:
            'An MP4 plays in every browser (iPhone .MOV files may not play on Windows). Up to 100MB; under 30 seconds is ideal.',
          width: '50%',
        },
        filterOptions: { mimeType: { contains: 'video/' } },
        label: 'Video file',
        relationTo: 'media',
        validate: (value: unknown, { siblingData }: { siblingData: unknown }) =>
          (siblingData as { source?: string })?.source !== 'upload' ||
          Boolean(value) ||
          'Choose or upload a video.',
      },
      {
        name: 'poster',
        type: 'upload',
        admin: {
          description: 'A still shown before it plays, and its shape (portrait or landscape).',
          width: '50%',
        },
        filterOptions: { mimeType: { contains: 'image/' } },
        relationTo: 'media',
      },
    ],
  },
]

/** A list of videos, e.g. on an event, an artist or a gallery. */
export const videos: ArrayField = {
  name: 'videos',
  type: 'array',
  fields: [...videoSourceFields, { name: 'title', type: 'text', required: true }],
}
