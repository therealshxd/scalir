import { describe, expect, it } from 'vitest'

import { checkAddress, sectionHref } from '@/core/post-sections/link'
import {
  fromClipboard,
  parseHtmlTable,
  parseTsv,
  pasteInto,
  readTable,
} from '@/core/post-sections/table'
import {
  chaptersOf,
  readingMinutes,
  sectionsFaqSchema,
  sectionsText,
} from '@/core/post-sections/text'

const rich = (text: string) => ({
  root: { type: 'root', children: [{ type: 'paragraph', children: [{ type: 'text', text }] }] },
})

describe('the Table section', () => {
  it('reads tab-separated text as a spreadsheet copies it, quoted cells keeping line breaks', () => {
    expect(parseTsv('A\tB\n"two\nlines"\t"say ""hi"""\n')).toEqual([
      ['A', 'B'],
      ['two\nlines', 'say "hi"'],
    ])
  })

  it('reads a Word table: merged cells keep the grid square, paragraphs become line breaks', () => {
    const html = `<table><tr><td><p>One</p><p>Two</p></td><td>B</td><td>C</td></tr>
      <tr><td colspan="2">Merged</td><td>C2</td></tr>
      <tr><td rowspan="2">Tall</td><td>B3</td><td>C3</td></tr>
      <tr><td>B4</td><td>C4</td></tr></table>`
    expect(parseHtmlTable(html, new DOMParser())).toEqual([
      ['One\nTwo', 'B', 'C'],
      ['Merged', '', 'C2'],
      ['Tall', 'B3', 'C3'],
      ['', 'B4', 'C4'],
    ])
  })

  it('never runs anything in pasted HTML', () => {
    const w = window as unknown as { pasted?: number }
    fromClipboard(
      '<table><tr><td>x</td></tr></table><img src="x" onerror="window.pasted=1">',
      '',
      new DOMParser(),
    )
    expect(w.pasted).toBeUndefined()
  })

  it('takes plain text with no tab or line as an ordinary paste', () => {
    expect(fromClipboard('', 'just words', new DOMParser())).toBeNull()
  })

  it('writes a paste in from the cell it lands in, growing the grid within the limits', () => {
    expect(
      pasteInto(
        [['a', 'b']],
        [
          ['1', '2', '3'],
          ['4', '5', '6'],
        ],
        0,
        1,
      ),
    ).toEqual([
      ['a', '1', '2', '3'],
      ['', '4', '5', '6'],
    ])
    const wide = [Array.from({ length: 20 }, (_, i) => String(i))]
    expect(pasteInto([['']], wide, 0, 0)[0]).toHaveLength(12)
  })

  it('draws only text cells, squared, with empty rows and columns at the end left off', () => {
    expect(
      readTable([
        ['a', 'b', ''],
        ['c', 3, ''],
        ['', '', ''],
      ]),
    ).toEqual([
      ['a', 'b'],
      ['c', ''],
    ])
    expect(readTable('not a table')).toEqual([])
  })
})

describe('section links', () => {
  it('refuses unsafe addresses', () => {
    expect(checkAddress('javascript:alert(1)')).not.toBe(true)
    expect(checkAddress('//evil.example')).not.toBe(true)
    expect(checkAddress('/contact')).toBe(true)
    expect(checkAddress('https://example.com')).toBe(true)
    expect(checkAddress('mailto:hello@example.com')).toBe(true)
  })

  it('goes nowhere without words, to an unsafe address, or to a page not published', () => {
    expect(sectionHref({ label: '', type: 'custom', url: '/contact' })).toBeNull()
    expect(sectionHref({ label: 'Go', type: 'custom', url: 'javascript:alert(1)' })).toBeNull()
    expect(sectionHref({ label: 'Go', type: 'custom', url: '/contact' })).toBe('/contact')
    expect(
      sectionHref({
        label: 'Go',
        type: 'internal',
        reference: { relationTo: 'pages', value: { id: 1, slug: 'about', _status: 'draft' } },
      }),
    ).toBeNull()
    expect(
      sectionHref({ label: 'Go', type: 'internal', reference: { relationTo: 'pages', value: 4 } }),
    ).toBeNull()
  })
})

describe('a post’s words', () => {
  const sections = [
    { blockType: 'postText', content: rich('one two three') },
    { blockType: 'postChapter', heading: 'Getting started', label: 'Part one' },
    {
      blockType: 'postTable',
      heading: 'Prices',
      table: [
        ['Plan', 'Price'],
        ['Starter', '£10'],
      ],
    },
    { blockType: 'postChapter', heading: 'Getting started' },
    {
      blockType: 'postFaqs',
      questions: [
        { question: 'Why?', answer: rich('Because.') },
        { question: ' ', answer: rich('x') },
      ],
    },
    { blockType: 'somethingElse', text: 'ignored' },
  ]

  it('collects the words of every section', () => {
    const text = sectionsText(sections)
    expect(text).toContain('one two three')
    expect(text).toContain('Starter £10')
    expect(text).toContain('Because.')
    expect(text).not.toContain('ignored')
  })

  it('counts at least a minute', () => {
    expect(readingMinutes(sections, 'An excerpt')).toBe(1)
    expect(readingMinutes([{ blockType: 'postText', content: rich('word '.repeat(1000)) }])).toBe(5)
  })

  it('marks up its questions, skipping empty ones', () => {
    const schema = sectionsFaqSchema(sections)
    expect(schema?.mainEntity).toEqual([
      {
        '@type': 'Question',
        name: 'Why?',
        acceptedAnswer: { '@type': 'Answer', text: 'Because.' },
      },
    ])
    expect(sectionsFaqSchema([{ blockType: 'postText' }])).toBeNull()
  })

  it('gives each chapter its own anchor, even with the same heading', () => {
    expect(chaptersOf(sections).map((c) => c.anchor)).toEqual([
      'chapter-getting-started',
      'chapter-getting-started-2',
    ])
  })
})
