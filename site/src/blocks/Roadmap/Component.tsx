import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'

import { SectionHeader } from '@/components/SectionHeader'
import RichText from '@/components/RichText'
import { roadmapStatuses, type RoadmapStatus } from '@/collections/RoadmapItems'
import type { RoadmapBlock as Props } from '@/payload-types'

import { findRoadmap } from './query'

const statusLabel = new Map<string, string>(roadmapStatuses.map((s) => [s.value, s.label]))
// The coloured tag beside a heading, as in the design; a group's own "badge" replaces it
const defaultBadge: Record<RoadmapStatus, string> = {
  shipped: 'Shipped',
  'in-progress': 'In progress',
  next: 'Soon',
  later: 'Exploring',
}

// The roadmap, grouped by status: a heading and badge on the left, the entries on the right
// (src/styles/roadmap.css; the look is in design/comps/png/site-sections-*.png). A section with no
// entries to show draws nothing.
export const RoadmapBlockComponent: React.FC<Props> = async ({
  anchor,
  app,
  description,
  eyebrow,
  eyebrowAccent,
  groups,
  heading,
  statuses,
}) => {
  const payload = await getPayload({ config: configPromise })
  const found = await findRoadmap((args) => payload.find(args), { statuses, app })
  if (!found.length) return null

  const own = new Map((groups ?? []).map((g) => [g.status, g]))
  const hasHeader = Boolean(eyebrow || heading || description)

  return (
    <section className="roadmap-section" id={anchor || undefined}>
      <div className="site-container">
        {hasHeader && <SectionHeader {...{ eyebrow, eyebrowAccent, heading, description }} split />}
        <div className="roadmap-groups">
          {found.map(({ status, items }) => {
            const g = own.get(status as RoadmapStatus)
            const label = g?.label || statusLabel.get(status) || status
            return (
              <section aria-labelledby={`roadmap-${status}`} className="roadmap-group" key={status}>
                <div className="roadmap-group-head">
                  <h3 className="roadmap-group-title" id={`roadmap-${status}`}>
                    {label}
                  </h3>
                  <span className={`roadmap-badge roadmap-badge--${status}`}>
                    {g?.badge || defaultBadge[status]}
                  </span>
                  {g?.note && <p className="roadmap-group-note">{g.note}</p>}
                </div>
                <ul className="roadmap-items">
                  {items.map((item) => (
                    <li className="roadmap-item" key={item.id}>
                      <div className="roadmap-item-main">
                        <h4 className="roadmap-item-title">{item.title}</h4>
                        {item.description ? (
                          <RichText
                            className="roadmap-item-text"
                            data={item.description as Parameters<typeof RichText>[0]['data']}
                          />
                        ) : null}
                      </div>
                      {item.shippedIn && <span className="roadmap-item-when">{item.shippedIn}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      </div>
    </section>
  )
}
