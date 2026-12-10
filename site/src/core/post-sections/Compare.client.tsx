'use client'

import React, { useState } from 'react'

/**
 * A before and after picture with a handle (the Before and after section): the after picture
 * underneath, the before one over it cut off at the handle. The handle is a range input stretched
 * over the picture, so a mouse, a finger and the arrow keys all move it, and a screen reader
 * announces it. Without scripts it rests halfway, showing half of each.
 */
export function Compare({
  before,
  after,
  labels,
}: {
  before: React.ReactNode
  after: React.ReactNode
  labels: { before: string; after: string; compare: string }
}) {
  const [position, setPosition] = useState(50)
  return (
    <div className="ps-compare" style={{ '--pos': `${position}%` } as React.CSSProperties}>
      <div className="ps-compare__layer">{after}</div>
      <div className="ps-compare__layer ps-compare__before">{before}</div>
      <span aria-hidden="true" className="ps-tag ps-compare__tag ps-compare__tag--before">
        {labels.before}
      </span>
      <span aria-hidden="true" className="ps-tag ps-compare__tag ps-compare__tag--after">
        {labels.after}
      </span>
      <span aria-hidden="true" className="ps-compare__handle" />
      <input
        aria-label={labels.compare}
        className="ps-compare__range"
        max={100}
        min={0}
        onChange={(event) => setPosition(Number(event.target.value))}
        type="range"
        value={position}
      />
    </div>
  )
}
