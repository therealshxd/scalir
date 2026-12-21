import React, { cache } from 'react'

import { NO_RESIZE, resolveStart } from '@/apps/image-optimiser/start'
import { embedUrl, registry, type AppId } from '@/apps/registry'
import type { AppSectionBlock as Props } from '@/payload-types'
import { fullAppUrl } from '@/utilities/fullAppUrl'

import { AppMount } from './AppMount.client'

// The anchors this request has used, so a second App section on a page gets `tool-2`, a third
// `tool-3` (React's cache() is per request; sections render in page order)
const usedAnchors = cache(() => new Set<string>())

export const uniqueAnchor = (wanted: string | null | undefined, used: Set<string>): string => {
  const base = wanted?.trim().replace(/^#/, '') || 'tool'
  let anchor = base
  for (let n = 2; used.has(anchor); n++) anchor = `${base}-${n}`
  used.add(anchor)
  return anchor
}

/** The tool's start options from the block's fields: empty (null) is absent, "Full size" is 100000 */
export const startFrom = (b: Pick<Props, 'goal' | 'format' | 'fullSize' | 'fitWithin' | 'maxMB' | 'qualityFloor'>) => ({
  goal: b.goal ?? null,
  format: b.format ?? null,
  maxDim: b.fullSize ? NO_RESIZE : (b.fitWithin ?? null),
  maxMB: b.maxMB ?? null,
  qualityFloor: b.qualityFloor ?? null,
})

// The App section: the server renders the app's shell (its idle state as HTML, so crawlers read
// it and the page does not shift), and the client loader swaps the live tool in. Never put this
// inside a rich text or .prose container: the tool brings its own styles.
export const AppSectionBlockComponent: React.FC<Props> = (block) => {
  const id = (block.app && block.app in registry ? block.app : 'image-optimiser') as AppId
  const app = registry[id]
  if (app.status !== 'live') return null

  const anchor = uniqueAnchor(block.anchor, usedAnchors())
  const options = startFrom(block)
  const start = resolveStart(options)
  const showFullApp = block.showFullApp ?? true
  const appUrl = fullAppUrl()
  const note = block.note?.trim() || null

  return (
    <section className="app-section" data-app-section>
      {/* The shell is set in the tool's face (src/styles/app-section.css): React hoists this to
          the head, so the font is there before first paint and the text does not re-wrap */}
      <link
        as="font"
        crossOrigin="anonymous"
        href="/fonts/atkinson-hyperlegible-next-latin-var.woff2"
        rel="preload"
        type="font/woff2"
      />
      <div className="site-container">
        {note && <p className="app-section-note">{note}</p>}
        <AppMount
          anchor={anchor}
          embed={embedUrl(id)}
          fullAppUrl={appUrl}
          options={{
            ...options,
            persist: block.rememberSettings === true,
            showFullApp,
          }}
        >
          <app.Shell anchor={anchor} fullAppUrl={appUrl} showFullApp={showFullApp} start={start} />
        </AppMount>
      </div>
    </section>
  )
}
