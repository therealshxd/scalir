import { describe, expect, it } from 'vitest'

import { lexicalText } from '@/core/lexicalText'

const text = (value: string) => ({ type: 'text', text: value })

describe('lexicalText (FAQPage answers, llms.txt)', () => {
  it('keeps paragraphs and list items on their own lines', () => {
    const value = {
      root: {
        type: 'root',
        children: [
          { type: 'paragraph', children: [text('Gates open at noon.')] },
          { type: 'list', children: [{ type: 'listitem', children: [text('Bring ID')] }] },
        ],
      },
    }
    expect(lexicalText(value)).toBe('Gates open at noon.\n- Bring ID')
  })

  it('keeps a soft line break between the words either side', () => {
    const value = {
      root: {
        type: 'root',
        children: [
          {
            type: 'paragraph',
            children: [text('Gates open 12:00'), { type: 'linebreak' }, text('Last entry 20:00')],
          },
        ],
      },
    }
    expect(lexicalText(value)).toBe('Gates open 12:00\nLast entry 20:00')
  })
})
