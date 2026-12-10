import React, { Fragment } from 'react'

// Renders a textarea value keeping its line breaks, so editors can break a
// heading exactly where the design does ("A new name.↵An experienced team.").
export const Lines: React.FC<{ text?: string | null }> = ({ text }) => {
  if (!text) return null
  const lines = text.split(/\r?\n/)
  return (
    <>
      {lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {line}
        </Fragment>
      ))}
    </>
  )
}
