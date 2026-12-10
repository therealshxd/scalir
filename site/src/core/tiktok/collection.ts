import type {
  CollectionBeforeValidateHook,
  CollectionConfig,
  CollectionSlug,
  TextFieldSingleValidation,
} from 'payload'

import { adminOnly } from '../access'
import { parseTikTokLink, TIKTOK_VIDEOS, tiktokPostedAt, tiktokPostUrl } from './links'
import { resolveTikTokLink } from './resolve'

/**
 * What was wrong with a link, found while saving, for the link's own check to say beside it (an
 * error thrown from a hook loses its words in the admin: core/docs/LESSONS.md → TikTok videos).
 * Kept with the link it's about and cleared at each save, so it never reaches another video.
 */
const LINK_PROBLEM = 'tiktokLinkProblem'
type LinkProblem = { url: string; message: string }

/** The fields that only ever come from the link */
const FROM_LINK = ['videoId', 'handle', 'postedAt'] as const

/**
 * A pasted link becomes the post's own address, its number, its account and when it was posted,
 * whatever came with it, so none of those can be typed in (a save without a new link keeps what the
 * saved one gave). A share link is followed to its post; a post already in the list is refused.
 */
const fromLink: CollectionBeforeValidateHook = async ({ data, originalDoc, req }) => {
  delete req.context[LINK_PROBLEM]
  if (!data) return data
  if (typeof data.url !== 'string') {
    const kept = { ...data }
    for (const field of FROM_LINK) delete kept[field]
    return kept
  }
  // Not a TikTok link at all: the link's check says so
  if (!parseTikTokLink(data.url)) return data
  const problem = (message: string) => {
    // On req.context itself, set after any operation given `req` (the count below), which
    // replaces req.context with a copy: the hook's own `context` may no longer be the one read
    req.context[LINK_PROBLEM] = { url: data.url, message } satisfies LinkProblem
    return data
  }

  const post = await resolveTikTokLink(data.url)
  if (!post) {
    return problem(
      'TikTok didn’t say which video that share link opens. Open the video in a browser and paste the address from the address bar.',
    )
  }
  const { totalDocs } = await req.payload.count({
    collection: TIKTOK_VIDEOS as CollectionSlug,
    req,
    where: {
      and: [
        { videoId: { equals: post.id } },
        ...(originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : []),
      ],
    },
  })
  if (totalDocs) return problem('That video is already in TikTok videos.')
  return {
    ...data,
    url: tiktokPostUrl(post.id, post.handle, post.type),
    videoId: post.id,
    handle: post.handle,
    // A number with no believable date sorts as saved now, never ahead of the newest
    postedAt:
      tiktokPostedAt(post.id)?.toISOString() ?? originalDoc?.postedAt ?? new Date().toISOString(),
  }
}

/** The link: one TikTok post, and nothing found wrong with it while saving. */
const validateLink: TextFieldSingleValidation = (value, { req }) => {
  const problem = req?.context?.[LINK_PROBLEM] as LinkProblem | undefined
  if (problem && problem.url === value) return problem.message
  return (
    Boolean(parseTikTokLink(value)) ||
    'That isn’t a link to a TikTok video. Open the video on TikTok and copy its link (Share → Copy link, or the address bar).'
  )
}

/**
 * TikTok videos (the tiktok module): the videos the TikTok sections show, newest first, each
 * pasted in as a link, as cards (the cover photo, or the title) that load TikTok's player when
 * pressed. TikTok's oEmbed no longer gives a video's cover, so covers are uploaded; later TikTok's
 * Display API can fill the list and its covers by itself (boilerplates PLAN.md → Later).
 */
export const tiktokVideosCollection = (): CollectionConfig => ({
  slug: TIKTOK_VIDEOS,
  access: { create: adminOnly, delete: adminOnly, read: adminOnly, update: adminOnly },
  admin: {
    defaultColumns: ['title', 'postedAt', 'cover'],
    description:
      'The videos the TikTok sections show, newest first. Paste a video’s link from TikTok (Share → Copy link in the app, or the address bar).',
    listSearchableFields: ['title', 'url'],
    useAsTitle: 'title',
  },
  defaultSort: '-postedAt',
  hooks: { beforeValidate: [fromLink] },
  labels: { plural: 'TikTok videos', singular: 'TikTok video' },
  fields: [
    {
      name: 'url',
      type: 'text',
      admin: {
        description:
          'e.g. https://www.tiktok.com/@yourname/video/7305… or a share link from the app (https://vm.tiktok.com/…).',
      },
      label: 'TikTok link',
      required: true,
      validate: validateLink,
    },
    {
      name: 'preview',
      type: 'ui',
      admin: { components: { Field: '@/core/tiktok/admin/TikTokPreview#TikTokPreview' } },
    },
    {
      name: 'title',
      type: 'text',
      admin: {
        description:
          'What the video shows, in a few words, for people who can’t see it, e.g. “Media wall with a fireplace in Ilford”.',
      },
      required: true,
    },
    {
      name: 'cover',
      type: 'upload',
      admin: {
        description:
          'A portrait photo for its card, ideally the video’s cover (9 by 16). Without one, the card shows the title on a plain background. TikTok’s player loads when someone presses play.',
      },
      filterOptions: { mimeType: { contains: 'image/' } },
      label: 'Cover photo',
      relationTo: 'media' as CollectionSlug,
    },
    {
      name: 'postedAt',
      type: 'date',
      admin: {
        date: { displayFormat: 'd MMM yyyy' },
        description: 'From the link: the newest show first.',
        position: 'sidebar',
        readOnly: true,
      },
      index: true,
      label: 'Posted',
    },
    {
      name: 'handle',
      type: 'text',
      admin: { position: 'sidebar', readOnly: true },
      label: 'Account',
    },
    {
      name: 'videoId',
      type: 'text',
      admin: { position: 'sidebar', readOnly: true },
      index: true,
      label: 'Video number',
      unique: true,
    },
  ],
})
