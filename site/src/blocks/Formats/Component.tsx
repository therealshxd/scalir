import React from 'react'

import type { FormatsBlock as Props } from '@/payload-types'

import { Section } from '../Section'

export const FormatsBlockComponent: React.FC<Props> = ({
  heading,
  subheading,
  anchor,
  inputLabel,
  outputLabel,
  inputFormats,
  outputFormats,
  note,
}) => {
  const groups = [
    { label: inputLabel, formats: inputFormats },
    { label: outputLabel, formats: outputFormats },
  ].filter((g) => g.formats?.length)
  return (
    <Section anchor={anchor} heading={heading} subheading={subheading}>
      <div className="st-formats">
        {groups.map((group, g) => (
          <div className="st-format-row" key={g}>
            <b>{group.label}</b>
            <ul className="st-chips">
              {(group.formats || []).map((f, i) => (
                <li key={f.id ?? i}>{f.format}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {note && <p className="st-fine">{note}</p>}
    </Section>
  )
}
