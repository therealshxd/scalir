import type { Block, Field } from 'payload'

/**
 * TikTok videos: the newest TikTok videos (Site settings → Features → TikTok videos, and the TikTok
 * videos list) in a row that scrolls sideways, with the account and its Follow button. `first` puts
 * the site's own fields at the top, e.g. "Hide this section" and its section header. A site draws it
 * with the core's TikTokFeedSection, or with TikTokTrack inside its own design.
 */
export const tiktokFeedBlock = ({ first = [] }: { first?: Field[] } = {}): Block => ({
  slug: 'tiktokFeed',
  interfaceName: 'TikTokFeedBlock',
  fields: [...first, ...tiktokFeedFields],
  labels: { singular: 'TikTok videos', plural: 'TikTok videos sections' },
})

/** How many videos, and whether the account shows above them: for a site's own TikTok block too. */
export const tiktokFeedFields: Field[] = [
  {
    type: 'row',
    fields: [
      {
        name: 'limit',
        type: 'number',
        admin: { description: 'How many of the newest videos to show.', width: '50%' },
        defaultValue: 12,
        label: 'Videos',
        max: 30,
        min: 1,
      },
      {
        name: 'showProfile',
        type: 'checkbox',
        admin: { style: { alignSelf: 'center' }, width: '50%' },
        defaultValue: true,
        label: 'Show the account and its Follow button',
      },
    ],
  },
]
