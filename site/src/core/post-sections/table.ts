// The Table section's grid: rows of cells as text, stored as JSON. Read for the page (readTable)
// and filled from a paste in the admin (fromClipboard): Excel, Google Sheets and Word put a table
// on the clipboard as HTML and as tab-separated text. Plain module: the admin and the page use it.

export type TableRows = string[][]

export const MAX_ROWS = 200
export const MAX_COLUMNS = 12

const clean = (cell: string) =>
  cell
    .replace(/ /g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim()

/**
 * The stored grid made safe to draw: text cells only, every row as long as the longest, empty
 * rows and columns at the end left off, within the limits.
 */
export const readTable = (value: unknown): TableRows => {
  if (!Array.isArray(value)) return []
  let rows = value
    .slice(0, MAX_ROWS)
    .map((row) =>
      Array.isArray(row)
        ? row.slice(0, MAX_COLUMNS).map((c) => (typeof c === 'string' ? c : ''))
        : [],
    )
  while (rows.length && rows[rows.length - 1].every((c) => !c.trim())) rows = rows.slice(0, -1)
  const width = rows.reduce((w, row) => {
    let last = row.length
    while (last && !row[last - 1].trim()) last--
    return Math.max(w, last)
  }, 0)
  return rows.map((row) => Array.from({ length: width }, (_, i) => row[i] ?? ''))
}

/** Tab-separated text, as spreadsheets copy it: a cell holding a line break or tab comes in quotes */
export const parseTsv = (text: string): TableRows => {
  const rows: TableRows = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const src = text.replace(/\r\n?/g, '\n').replace(/\n$/, '')
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === '\t') {
      row.push(cell)
      cell = ''
    } else if (ch === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  row.push(cell)
  rows.push(row)
  return rows.map((r) => r.map(clean))
}

/**
 * The first table in some HTML (Word, Excel, Google Sheets, a web page), as rows of text. A cell
 * spanning columns or rows fills the cells it covers with empty ones, so the grid stays square.
 */
export const parseHtmlTable = (html: string, parser: DOMParser): TableRows | null => {
  // Parsed into a document of its own, which is inert: nothing in the paste runs or loads
  const table = parser.parseFromString(html, 'text/html').querySelector('table')
  if (!table) return null
  const rows: TableRows = []
  const pending: Record<string, true> = {}
  table.querySelectorAll('tr').forEach((tr, r) => {
    if (tr.closest('table') !== table) return
    const row: string[] = []
    let c = 0
    tr.querySelectorAll(':scope > td, :scope > th').forEach((cellEl) => {
      while (pending[`${r}:${c}`]) {
        row[c] = ''
        c++
      }
      const el = cellEl as HTMLTableCellElement
      // Line breaks and paragraphs inside a cell stay as line breaks
      el.querySelectorAll('br').forEach((br) => br.replaceWith('\n'))
      el.querySelectorAll('p').forEach((p, i) => i > 0 && p.prepend('\n'))
      row[c] = clean(el.textContent ?? '')
      const span = Math.max(1, Math.min(MAX_COLUMNS, el.colSpan || 1))
      const down = Math.max(1, Math.min(MAX_ROWS, el.rowSpan || 1))
      for (let dr = 0; dr < down; dr++)
        for (let dc = 0; dc < span; dc++) {
          if (dr === 0 && dc === 0) continue
          if (dr === 0) row[c + dc] = ''
          else pending[`${r + dr}:${c + dc}`] = true
        }
      c += span
    })
    while (pending[`${r}:${c}`]) {
      row[c] = ''
      c++
    }
    rows.push(row)
  })
  return rows.length ? rows : null
}

/** A table from the clipboard: its HTML when that holds a table, else tab-separated text */
export const fromClipboard = (html: string, text: string, parser: DOMParser): TableRows | null => {
  const fromHtml = html ? parseHtmlTable(html, parser) : null
  if (fromHtml?.length) return square(fromHtml)
  if (!text.includes('\t') && !text.includes('\n')) return null
  return square(parseTsv(text))
}

/** Every row as long as the longest, within the limits */
export const square = (rows: TableRows): TableRows => {
  const kept = rows.slice(0, MAX_ROWS).map((r) => r.slice(0, MAX_COLUMNS))
  const width = Math.max(1, ...kept.map((r) => r.length))
  return kept.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ''))
}

/**
 * The grid with a paste written into it from a cell: rows and columns are added where it runs
 * past the edge, up to the limits
 */
export const pasteInto = (
  grid: TableRows,
  paste: TableRows,
  row: number,
  col: number,
): TableRows => {
  const height = Math.min(MAX_ROWS, Math.max(grid.length, row + paste.length))
  const width = Math.min(MAX_COLUMNS, Math.max(grid[0]?.length ?? 0, col + (paste[0]?.length ?? 0)))
  const next = Array.from({ length: height }, (_, r) =>
    Array.from({ length: width }, (_, c) => grid[r]?.[c] ?? ''),
  )
  paste.forEach((cells, r) =>
    cells.forEach((cell, c) => {
      if (row + r < height && col + c < width) next[row + r][col + c] = cell
    }),
  )
  return next
}
