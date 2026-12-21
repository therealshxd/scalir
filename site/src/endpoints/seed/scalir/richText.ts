// A small builder for Lexical rich text, so the imported copy can be written as plain strings.
// Inline markup: **bold**, *italic*, `code`, [label](url). Links to other sites open in a new tab.
// Block helpers: p, ul, ol, h3. Everything returns Lexical JSON as the Payload editor stores it.

type Node = Record<string, unknown>

const text = (value: string, format = 0): Node => ({
  type: 'text',
  text: value,
  format,
  detail: 0,
  mode: 'normal',
  style: '',
  version: 1,
})

const block = (type: string, children: Node[], extra: Node = {}): Node => ({
  type,
  children,
  direction: 'ltr',
  format: '',
  indent: 0,
  version: 1,
  ...extra,
})

/** Links to other sites open in a new tab; scalir.org and its subdomains do not. */
const opensInNewTab = (url: string) => {
  try {
    const { protocol, hostname } = new URL(url)
    if (protocol !== 'https:' && protocol !== 'http:') return false
    return hostname !== 'scalir.org' && !hostname.endsWith('.scalir.org')
  } catch {
    return false
  }
}

const TOKEN = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g

/** One line of marked-up text as Lexical inline nodes. */
export const inline = (source: string): Node[] =>
  source
    .split(TOKEN)
    .filter(Boolean)
    .map((part): Node => {
      if (part.startsWith('**')) return text(part.slice(2, -2), 1)
      if (part.startsWith('*')) return text(part.slice(1, -1), 2)
      if (part.startsWith('`')) return text(part.slice(1, -1), 16)
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
      if (link) {
        const url = link[2]
        return block('link', inline(link[1]), {
          version: 3,
          fields: { linkType: 'custom', newTab: opensInNewTab(url), url },
        })
      }
      return text(part)
    })

export const p = (source: string): Node => block('paragraph', inline(source), { textFormat: 0 })
export const h3 = (source: string): Node => block('heading', inline(source), { tag: 'h3' })

const list = (type: 'bullet' | 'number', items: string[]): Node =>
  block(
    'list',
    items.map((item, i) => block('listitem', inline(item), { value: i + 1 })),
    { listType: type, start: 1, tag: type === 'bullet' ? 'ul' : 'ol' },
  )
export const ul = (items: string[]) => list('bullet', items)
export const ol = (items: string[]) => list('number', items)

/** The editor's saved value for these blocks. */
export const rich = (...blocks: Node[]) => ({
  root: block('root', blocks),
})

/** Plain text of marked-up copy (for fields that take no rich text). */
export const plain = (source: string) =>
  source
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
