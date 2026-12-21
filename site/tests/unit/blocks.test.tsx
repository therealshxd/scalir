// @vitest-environment node
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { RenderBlocks } from '@/blocks/RenderBlocks'
import { layoutBlocks } from '@/blocks/layoutBlocks'
import { PAGE_INTRO_MESSAGE, validateLayout } from '@/blocks/validateLayout'

// next/link and next/image need no router here
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

const rich = (text: string) =>
  ({
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: [
        {
          type: 'paragraph',
          format: '',
          indent: 0,
          version: 1,
          direction: 'ltr',
          children: [{ type: 'text', text, format: 0, detail: 0, mode: 'normal', style: '', version: 1 }],
        },
      ],
    },
  }) as never

const url = (path: string) => ({ link: { type: 'custom', url: path, label: `Go ${path}` } })

const fixtures = {
  pageIntro: { heading: 'The page heading', lead: rich('Lead text.'), showBreadcrumb: true },
  text: { heading: 'Text heading', body: rich('Body text.') },
  steps: { heading: 'Steps heading', steps: [{ title: 'One', body: 'First.' }] },
  factTable: {
    heading: 'Table heading',
    columns: [{ label: '' }, { label: 'HEIC' }],
    rows: [{ cells: [{ text: 'Made by' }, { text: 'Apple' }] }],
  },
  comparison: {
    heading: 'Comparison heading',
    competitorName: 'Other',
    rows: [{ feature: 'Uploads', scalir: 'None', other: 'Yes' }],
    verdict: 'Scalir wins.',
  },
  crossLinks: { heading: 'Links heading', links: [{ ...url('/features'), blurb: 'More.' }] },
  featureCards: { heading: 'Cards heading', cards: [{ title: 'Card', body: 'Text.' }] },
  formats: {
    heading: 'Formats heading',
    inputLabel: 'Input',
    outputLabel: 'Output',
    inputFormats: [{ format: 'HEIC' }],
    outputFormats: [{ format: 'JPG' }],
  },
  code: { heading: 'Code heading', code: 'docker run scalir', copyLabel: 'Copy', copiedLabel: 'Copied' },
  downloadCards: {
    heading: 'Downloads heading',
    cards: [{ platform: 'Windows', label: 'For Windows', ...url('https://example.com/a.msi') }],
  },
} satisfies Record<string, Record<string, unknown>>

const render = (blocks: unknown[], page?: { breadcrumb?: string; path?: string }) =>
  renderToStaticMarkup(<RenderBlocks blocks={blocks as never} page={page} />)

describe('layout validation', () => {
  it('needs exactly one page intro, with the message', () => {
    expect(validateLayout([])).toBe(PAGE_INTRO_MESSAGE)
    expect(validateLayout(undefined)).toBe(PAGE_INTRO_MESSAGE)
    expect(validateLayout([{ blockType: 'text' }])).toBe(PAGE_INTRO_MESSAGE)
    expect(validateLayout([{ blockType: 'pageIntro' }, { blockType: 'pageIntro' }])).toBe(
      "Each page needs one page intro: it holds the page's main heading.",
    )
    expect(validateLayout([{ blockType: 'text' }, { blockType: 'pageIntro' }])).toBe(true)
  })
})

describe('the sections', () => {
  it('has a block for every slug RenderBlocks draws', () => {
    const slugs = layoutBlocks('pages').map((b) => b.slug)
    for (const slug of Object.keys(fixtures)) expect(slugs).toContain(slug)
  })

  it('draws the h1 only from the page intro, and every other heading at h2', () => {
    for (const [blockType, data] of Object.entries(fixtures)) {
      const html = render([{ blockType, ...data }])
      const h1s = html.match(/<h1[ >]/g) ?? []
      expect(h1s.length, blockType).toBe(blockType === 'pageIntro' ? 1 : 0)
      if (blockType !== 'pageIntro') {
        const heading = (data as { heading: string }).heading
        expect(html, blockType).toContain(`<h2>${heading}</h2>`)
      }
    }
  })

  it('the note and sections without a heading have no h1 and draw their text', () => {
    const html = render([{ blockType: 'note', body: rich('Careful.'), tone: 'warning' }])
    expect(html).toContain('st-note--warning')
    expect(html).toContain('Careful.')
    expect(html).not.toContain('<h1')
  })

  it('puts step and card titles at h3 under a heading, h2 without one', () => {
    expect(render([{ blockType: 'steps', ...fixtures.steps }])).toContain('<h3>One</h3>')
    expect(render([{ blockType: 'steps', steps: fixtures.steps.steps }])).toContain('<h2>One</h2>')
    expect(render([{ blockType: 'featureCards', ...fixtures.featureCards }])).toContain('<h3>Card</h3>')
  })

  it('shows the breadcrumb trail only off the home page', () => {
    const intro = [{ blockType: 'pageIntro', ...fixtures.pageIntro }]
    const trail = render(intro, { breadcrumb: 'HEIC to JPG', path: '/convert/heic-to-jpg' })
    expect(trail).toContain('aria-label="Breadcrumb"')
    expect(trail).toContain('HEIC to JPG')
    expect(render(intro, { breadcrumb: 'Home', path: '/' })).not.toContain('Breadcrumb')
    expect(render(intro)).not.toContain('Breadcrumb')
  })

  it('leaves hidden sections out, and draws full addresses as plain anchors', () => {
    expect(render([{ blockType: 'text', hideSection: true, ...fixtures.text }])).toBe('')
    const html = render([
      { blockType: 'crossLinks', heading: 'L', links: [{ ...url('https://app.scalir.org/') }] },
    ])
    expect(html).toContain('href="https://app.scalir.org/"')
  })

  it('draws no empty heading for steps and code without one, and names each copy button', () => {
    const steps = render([{ blockType: 'steps', steps: [{ title: 'Only', body: 'b' }] }])
    expect(steps).not.toContain('<h2></h2>')
    expect(steps).toContain('<h2>Only</h2>')
    const code = render([{ blockType: 'code', code: 'x', language: 'Docker run', copyLabel: 'Copy', copiedLabel: 'Copied' }])
    expect(code).not.toMatch(/<h2/)
    expect(code).toContain('aria-label="Copy Docker run"')
  })

  it('draws buttons on the page intro and text, and badges on text and download cards', () => {
    const links = [{ ...url('/#tool'), style: 'secondary' }, { ...url('/roadmap'), style: 'primary' }]
    const intro = render([{ blockType: 'pageIntro', heading: 'H', links }])
    expect(intro).toContain('st-btn st-btn--secondary')
    expect(intro).toContain('href="/#tool"')
    const text = render([{ blockType: 'text', heading: 'T', body: rich('b'), badge: 'Recommended', links }])
    expect(text).toContain('Recommended')
    expect(text).toContain('st-btn--primary')
    const dl = render([{ blockType: 'downloadCards', cards: [{ platform: 'Win', label: 'l', badge: 'Available now', ...url('https://x.test/a') }] }])
    expect(dl).toContain('Available now')
  })

  it('draws feature card bodies as rich text', () => {
    const html = render([{ blockType: 'featureCards', heading: 'F', cards: [{ title: 'C', body: rich('Rich body.') }] }])
    expect(html).toContain('Rich body.')
  })
})
