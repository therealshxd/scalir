import React from 'react'

import type { FactTableBlock as Props } from '@/payload-types'

import { Section } from '../Section'

export const FactTableBlockComponent: React.FC<Props> = ({
  heading,
  subheading,
  anchor,
  columns,
  rows,
}) => {
  const cols = columns || []
  return (
    <Section anchor={anchor} heading={heading} subheading={subheading}>
      <div className="st-table-wrap" tabIndex={0}>
        <table className="st-table">
          <caption className="st-vh">{heading}</caption>
          <thead>
            <tr>
              {cols.map((col, i) => (
                <th className={cn0(i === 0 && !col.label)} key={col.id ?? i} scope="col">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(rows || []).map((row, r) => (
              <tr key={row.id ?? r}>
                {(row.cells || []).map((cell, c) =>
                  c === 0 ? (
                    <th key={cell.id ?? c} scope="row">
                      {cell.text}
                    </th>
                  ) : (
                    <td key={cell.id ?? c}>{cell.text}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  )
}

const cn0 = (hidden: boolean) => (hidden ? 'st-vh' : undefined)
