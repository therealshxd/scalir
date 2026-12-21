import React from 'react'

import type { ComparisonBlock as Props } from '@/payload-types'

import { Section } from '../Section'

export const ComparisonBlockComponent: React.FC<Props> = ({
  heading,
  subheading,
  anchor,
  competitorName,
  rows,
  verdict,
}) => (
  <Section anchor={anchor} heading={heading} subheading={subheading}>
    <div className="st-table-wrap" tabIndex={0}>
      <table className="st-table">
        <caption className="st-vh">{heading}</caption>
        <thead>
          <tr>
            <th className="st-vh" scope="col">
              Feature
            </th>
            <th scope="col">Scalir</th>
            <th scope="col">{competitorName}</th>
          </tr>
        </thead>
        <tbody>
          {(rows || []).map((row, i) => (
            <tr key={row.id ?? i}>
              <th scope="row">{row.feature}</th>
              <td>{row.scalir}</td>
              <td>{row.other}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    {verdict && <p className="st-verdict">{verdict}</p>}
  </Section>
)
