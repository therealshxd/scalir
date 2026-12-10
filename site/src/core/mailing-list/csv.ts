/**
 * Rows as CSV (RFC 4180, CRLF line ends). Cells are quoted when needed, and a cell starting with
 * =, +, - or @ gets a leading apostrophe so a spreadsheet never runs it as a formula.
 */
export function toCsv(rows: (string | number | boolean | null | undefined)[][]) {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          let value = cell == null ? '' : String(cell)
          if (/^[=+\-@\t\r]/.test(value)) value = `'${value}`
          return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
        })
        .join(','),
    )
    .join('\r\n')
}

/**
 * Rows from CSV text (RFC 4180: quoted cells, doubled quotes, line breaks inside quotes, CRLF or
 * LF), as Excel, Numbers and Google Sheets save it. A leading byte order mark is dropped, and so
 * are empty lines.
 */
export function parseCsv(text: string): string[][] {
  return parseCsvLines(text).map((row) => row.cells)
}

/** As parseCsv, with the spreadsheet line each row starts on (for "Row N" in reports). */
export function parseCsvLines(text: string): { cells: string[]; line: number }[] {
  const rows: { cells: string[]; line: number }[] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  let line = 1
  let start = 1
  const input = text.replace(/^﻿/, '')
  for (let i = 0; i < input.length; i++) {
    const char = input[i]
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        cell += '"'
        i++
      } else if (char === '"') {
        quoted = false
      } else {
        if (char === '\n') line++
        cell += char
      }
    } else if (char === '"' && cell === '') {
      quoted = true
    } else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i++
      row.push(cell)
      if (row.some((c) => c.trim())) rows.push({ cells: row, line: start })
      row = []
      cell = ''
      line++
      start = line
    } else {
      cell += char
    }
  }
  row.push(cell)
  if (row.some((c) => c.trim())) rows.push({ cells: row, line: start })
  return rows
}
