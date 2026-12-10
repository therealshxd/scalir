'use client'

import { FieldDescription, FieldError, FieldLabel, useField } from '@payloadcms/ui'
import type { JSONFieldClientComponent } from 'payload'
import React, { useCallback, useMemo } from 'react'

import { fromClipboard, MAX_COLUMNS, MAX_ROWS, pasteInto, square, type TableRows } from '../table'

/**
 * The Table section's grid (../blocks.ts → postTable), like a small spreadsheet: type in a cell,
 * or paste a table copied from Excel, Word or Google Sheets into any cell and it fills the grid
 * from there, adding rows and columns as needed. Styled in src/core/admin/core.scss.
 */
export const TableEditor: JSONFieldClientComponent = ({ field, path }) => {
  const { value, setValue, showError, errorMessage } = useField<TableRows>({ path })
  const grid = useMemo(() => {
    const rows = Array.isArray(value) ? square(value as TableRows) : [['']]
    return rows.length ? rows : [['']]
  }, [value])
  const width = grid[0]?.length ?? 1

  const set = useCallback((next: TableRows) => setValue(next), [setValue])

  const edit = (r: number, c: number, text: string) =>
    set(grid.map((row, i) => (i === r ? row.map((cell, j) => (j === c ? text : cell)) : row)))

  const onPaste = (r: number, c: number) => (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const html = e.clipboardData.getData('text/html')
    const text = e.clipboardData.getData('text/plain')
    const paste = fromClipboard(html, text, new DOMParser())
    // One cell of plain text pastes as usual
    if (!paste || (paste.length === 1 && paste[0].length === 1 && !html.includes('<table'))) return
    e.preventDefault()
    set(pasteInto(grid, paste, r, c))
  }

  const addRow = (at = grid.length) =>
    grid.length < MAX_ROWS &&
    set([...grid.slice(0, at), Array.from({ length: width }, () => ''), ...grid.slice(at)])
  const addColumn = () => width < MAX_COLUMNS && set(grid.map((row) => [...row, '']))
  const removeRow = (r: number) => grid.length > 1 && set(grid.filter((_, i) => i !== r))
  const removeColumn = (c: number) =>
    width > 1 && set(grid.map((row) => row.filter((_, j) => j !== c)))

  const description = field.admin?.description

  return (
    <div className="field-type ps-table-editor">
      <FieldLabel label={field.label ?? 'Table'} path={path} required={field.required} />
      <div className="ps-table-editor__scroll">
        <table>
          <thead>
            <tr>
              {grid[0].map((_, c) => (
                <th key={c} scope="col">
                  <span>{String.fromCharCode(65 + c)}</span>
                  {width > 1 && (
                    <button
                      aria-label={`Remove column ${String.fromCharCode(65 + c)}`}
                      onClick={() => removeColumn(c)}
                      type="button"
                    >
                      ×
                    </button>
                  )}
                </th>
              ))}
              <th aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {grid.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c}>
                    <textarea
                      aria-label={`Row ${r + 1}, column ${String.fromCharCode(65 + c)}`}
                      onChange={(e) => edit(r, c, e.target.value)}
                      onPaste={onPaste(r, c)}
                      rows={Math.min(4, Math.max(1, cell.split('\n').length))}
                      value={cell}
                    />
                  </td>
                ))}
                <td className="ps-table-editor__row-actions">
                  {grid.length > 1 && (
                    <button
                      aria-label={`Remove row ${r + 1}`}
                      onClick={() => removeRow(r)}
                      type="button"
                    >
                      ×
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="ps-table-editor__actions">
        <button
          className="btn btn--style-secondary btn--size-small"
          disabled={grid.length >= MAX_ROWS}
          onClick={() => addRow()}
          type="button"
        >
          Add a row
        </button>
        <button
          className="btn btn--style-secondary btn--size-small"
          disabled={width >= MAX_COLUMNS}
          onClick={addColumn}
          type="button"
        >
          Add a column
        </button>
      </div>
      {showError && <FieldError message={errorMessage} path={path} showError />}
      {description && <FieldDescription description={description} path={path} />}
    </div>
  )
}
