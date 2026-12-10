import type { Media } from '@/payload-types'

import { loaded } from '../media'
import { youtubeId } from './youtube'

/** A video as the video fields store it (./fields.ts): on a record, in a gallery, in a Video section. */
export type Video = {
  id?: string | null
  source?: 'youtube' | 'upload' | null
  url?: string | null
  file?: Media | number | null
  poster?: Media | number | null
  title: string
}

/** An uploaded video taller than it is wide (by its poster), like a phone clip. */
export const isPortrait = (video: Video) => {
  const poster = video.source === 'upload' ? loaded(video.poster) : null
  return Boolean(poster?.width && poster?.height && poster.height > poster.width)
}

/** Whether a video has something to play: a YouTube id, or an uploaded file. */
export const isPlayable = (video: Video) =>
  video.source === 'upload' ? Boolean(loaded(video.file)) : Boolean(youtubeId(video.url))
