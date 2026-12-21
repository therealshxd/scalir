import type React from 'react'

import { ImageOptimiserShell } from './image-optimiser/Shell'
import type { ShellProps } from './types'

// The apps the site can show. One entry per app under apps/: its name, whether it is live, where
// its embed bundle is served from, the shell the server renders before the bundle loads and its
// structured data. Adding an app means adding it here, and `AppId` below.
export type AppId = 'image-optimiser' | 'pdf-compressor'

export type AppEntry = {
  name: string
  status: 'live' | 'soon'
  /** Where the embed bundle is served from (site/public/apps/<id>/, built by scripts/apps-build.mjs) */
  base: string
  /** The roadmap entry a "soon" app links to */
  roadmapPath?: string
  Shell: React.FC<ShellProps>
  jsonLd: () => Record<string, unknown>
}

const comingSoon: React.FC<ShellProps> = () => null

export const registry: Record<AppId, AppEntry> = {
  'image-optimiser': {
    name: 'Image optimiser',
    status: 'live',
    base: '/apps/image-optimiser/',
    Shell: ImageOptimiserShell,
    jsonLd: () => ({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Scalir image optimiser',
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Any (runs in the browser)',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' },
    }),
  },
  'pdf-compressor': {
    name: 'PDF compressor',
    status: 'soon',
    base: '/apps/pdf-compressor/',
    roadmapPath: '/roadmap',
    Shell: comingSoon,
    jsonLd: () => ({}),
  },
}

export const liveApps = (Object.keys(registry) as AppId[]).filter((id) => registry[id].status === 'live')

export const embedUrl = (id: AppId) => `${registry[id].base}embed.js`
