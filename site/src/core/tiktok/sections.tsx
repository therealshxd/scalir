import NextImage from 'next/image'
import React from 'react'

import { coreUi } from '@/core.ui'

import { cn } from '../cn'
import { PlatformIcon } from '../PlatformIcon'
import { getTikTokFeed, type TikTokProfile } from './data'
import { TikTokTrack } from './TikTokVideo'

/**
 * The account above the videos: its photo and username, the followers line and a Follow button to
 * it on TikTok. `buttonClassName` gives the button the site's look (default: the main button).
 */
export function TikTokProfileRow({
  profile,
  buttonClassName,
  className,
}: {
  profile: TikTokProfile
  buttonClassName?: string
  className?: string
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-8 gap-y-4', className)}>
      <div className="flex items-center gap-3">
        {profile.photo && (
          <NextImage
            alt=""
            className="size-12 rounded-full object-cover"
            height={48}
            src={profile.photo.url}
            width={48}
          />
        )}
        <div className="leading-tight">
          <div className="font-semibold">{profile.handle}</div>
          {profile.followers && (
            <div className={cn('text-sm', coreUi.muted)}>{profile.followers}</div>
          )}
        </div>
      </div>
      <a
        className={cn('inline-flex items-center gap-2', buttonClassName ?? coreUi.button)}
        href={profile.url}
        rel="noopener noreferrer"
        target="_blank"
      >
        <PlatformIcon className="size-4" icon="tiktok" />
        {profile.followLabel}
      </a>
    </div>
  )
}

/**
 * The TikTok videos section for a site with no design of its own for it: the site's heading, the
 * account and the newest videos in a row that scrolls sideways. Nothing while the tiktok module is
 * off or there are no videos.
 */
export async function TikTokFeedSection({
  header,
  limit,
  showProfile,
}: {
  /** The site's section header (eyebrow, heading, text) */
  header?: React.ReactNode
  limit?: number | null
  showProfile?: boolean | null
}) {
  const feed = await getTikTokFeed(limit || 12)
  if (!feed) return null
  return (
    <section className={coreUi.section}>
      <div className={coreUi.container}>
        {header}
        {showProfile !== false && feed.profile && (
          <TikTokProfileRow className="mt-8" profile={feed.profile} />
        )}
        <div className="mt-6">
          <TikTokTrack videos={feed.videos} />
        </div>
      </div>
    </section>
  )
}
