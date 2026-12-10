type LexicalNode = { type?: string; text?: string; children?: LexicalNode[] }

const BLOCK_TYPES = new Set(['paragraph', 'heading', 'listitem', 'quote'])

/** Rich text as plain text: blocks on separate lines, list items with a dash. */
export const lexicalText = (value: unknown): string => {
  const walk = (node: LexicalNode): string => {
    // A soft line break (Shift+Enter) or a tab still separates the words either side
    if (node.type === 'linebreak') return '\n'
    if (node.type === 'tab') return ' '
    const inner = node.text ?? (node.children || []).map(walk).join('')
    if (node.type === 'listitem') return `- ${inner}\n`
    return BLOCK_TYPES.has(node.type || '') ? `${inner}\n` : inner
  }
  const root = (value as { root?: LexicalNode } | null)?.root
  return root
    ? walk(root)
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    : ''
}
