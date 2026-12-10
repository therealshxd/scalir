import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { tableConverters } from '@/core/richText'

type Node = {
  type: string
  text?: string
  headerState?: number
  colSpan?: number
  children?: Node[]
}

// What Payload's RichText hands each converter: the node, and a way to draw its children
const draw = (node: Node): React.ReactNode => {
  const nodesToJSX = ({ nodes }: { nodes: Node[] }) =>
    nodes.map((child, i) => <React.Fragment key={i}>{draw(child)}</React.Fragment>)
  const convert = (tableConverters as Record<string, unknown>)[node.type] as
    ((args: { node: Node; nodesToJSX: typeof nodesToJSX }) => React.ReactNode) | undefined
  if (convert) return convert({ node, nodesToJSX })
  return node.text ?? nodesToJSX({ nodes: node.children ?? [] })
}

const cell = (text: string, headerState = 0, colSpan?: number): Node => ({
  type: 'tablecell',
  headerState,
  colSpan,
  children: [{ type: 'paragraph', children: [{ type: 'text', text }] }],
})
const row = (...cells: Node[]): Node => ({ type: 'tablerow', children: cells })

describe('Tables in rich text', () => {
  it('draw a heading row and a heading column as th with their scope, the rest as td', () => {
    const html = renderToStaticMarkup(
      <>
        {draw({
          type: 'table',
          children: [
            row(cell('Feature', 1), cell('Bespoke', 1)),
            row(cell('Fit', 2), cell('Exact')),
          ],
        })}
      </>,
    )
    expect(html).toBe(
      '<div class="rich-text-table"><table><tbody>' +
        '<tr><th scope="col">Feature</th><th scope="col">Bespoke</th></tr>' +
        '<tr><th scope="row">Fit</th><td>Exact</td></tr>' +
        '</tbody></table></div>',
    )
  })

  it('keep a cell spanning columns, and no inline styles for the site to fight', () => {
    const html = renderToStaticMarkup(
      <>{draw({ type: 'table', children: [row(cell('Both', 0, 2))] })}</>,
    )
    // React writes colSpan; HTML attribute names aren't case-sensitive
    expect(html).toMatch(/<td colspan="2">Both<\/td>/i)
    expect(html).not.toContain('style=')
    expect(html).not.toContain('role=')
  })
})
