// The only place that knows the sections' field names (src/blocks/*/config.ts). The imported page
// data is written with these helpers, so a rename in a section's config is a one-file change here.
import { rich, p } from './richText'

export type Raw = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/** A link to a path on this site, or any URL. */
export const link = (url: string, label: string, newTab = false): Raw => ({
  link: { type: 'custom', url, label, newTab },
})

/** Call-to-action buttons: [label, address, style]. */
export type Action = [label: string, url: string, style?: 'primary' | 'secondary']
export const actions = (list: Action[] = []): Raw =>
  list.length
    ? { links: list.map(([label, url, style = 'primary']) => ({ ...link(url, label, /^https?:\/\/(?!app\.scalir\.org)/.test(url)), style })) }
    : {}

export const pageIntro = (heading: string, lead?: string, opts: Raw = {}, buttons: Action[] = []): Raw => ({
  blockType: 'pageIntro',
  heading,
  ...(lead ? { lead: rich(p(lead)) } : {}),
  showBreadcrumb: true,
  ...actions(buttons),
  ...opts,
})

type Head = { heading?: string; subheading?: string }

/** `body` is rich text built with richText.ts; `image` is a media key resolved by the import. */
export const text = (
  o: Head & { body: Raw; image?: string; imageSide?: 'left' | 'right'; caption?: string; badge?: string; buttons?: Action[] },
): Raw => {
  const { buttons, ...rest } = o
  return { blockType: 'text', ...rest, ...actions(buttons) }
}

export const steps = (o: Head & { steps: { title: string; body: string }[] }): Raw => ({
  blockType: 'steps',
  ...o,
  steps: o.steps.map((s) => ({ title: s.title, body: s.body })),
})

export const factTable = (o: Head & { columns: string[]; rows: string[][] }): Raw => ({
  blockType: 'factTable',
  heading: o.heading,
  subheading: o.subheading,
  columns: o.columns.map((label) => ({ label })),
  rows: o.rows.map((cells) => ({ cells: cells.map((t) => ({ text: t })) })),
})

export const comparison = (o: Head & { competitor: string; rows: { feature: string; scalir: string; other: string }[]; verdict: string }): Raw => ({
  blockType: 'comparison',
  heading: o.heading,
  subheading: o.subheading,
  competitorName: o.competitor,
  rows: o.rows,
  verdict: o.verdict,
})

export const crossLinks = (o: Head & { links: { path: string; label: string; blurb?: string }[] }): Raw => ({
  blockType: 'crossLinks',
  heading: o.heading,
  subheading: o.subheading,
  links: o.links.map((l) => ({ ...link(l.path, l.label), blurb: l.blurb })),
})

export const featureCards = (o: Head & { cards: { title: string; body: string }[] }): Raw => ({
  blockType: 'featureCards',
  heading: o.heading,
  subheading: o.subheading,
  cards: o.cards.map((c) => ({ title: c.title, body: rich(p(c.body)) })),
})

export const note = (body: Raw, tone: 'info' | 'warning' = 'info'): Raw => ({ blockType: 'note', body, tone })
export const noteText = (...paragraphs: string[]) => note(rich(...paragraphs.map(p)))

export const formats = (o: Head & { input: string[]; output: string[]; note?: string }): Raw => ({
  blockType: 'formats',
  heading: o.heading,
  subheading: o.subheading,
  inputLabel: 'Input',
  outputLabel: 'Output',
  inputFormats: o.input.map((format) => ({ format })),
  outputFormats: o.output.map((format) => ({ format })),
  note: o.note,
})

export const code = (o: Head & { intro?: string; code: string; language?: string }): Raw => ({
  blockType: 'code',
  heading: o.heading,
  subheading: o.subheading,
  intro: o.intro,
  code: o.code,
  language: o.language ?? 'Shell',
  copyLabel: 'Copy',
  copiedLabel: 'Copied',
})

export const downloadCards = (o: Head & { cards: { platform: string; label: string; filePattern: string; url: string }[] }): Raw => ({
  blockType: 'downloadCards',
  heading: o.heading,
  subheading: o.subheading,
  cards: o.cards.map((c) => ({
    platform: c.platform,
    label: c.label,
    filePattern: c.filePattern,
    ...link(c.url, 'Download', true),
  })),
})

export type AppPreset = { goal?: string; format?: string; fullSize?: boolean; fitWithin?: number; maxMB?: number; qualityFloor?: number }
export const appSection = (o: AppPreset & { note?: string; rememberSettings?: boolean }): Raw => ({
  blockType: 'appSection',
  app: 'image-optimiser',
  ...o,
  showFullApp: true,
  anchor: 'tool',
})

/** A FAQ section; `questions` are FAQ keys, turned into ids by the import. */
export const faqSection = (heading: string, questions: string[], description?: string, openFirst = false): Raw => ({
  blockType: 'faq',
  heading,
  description,
  questions,
  openFirst,
  anchor: 'faqs',
})

export const roadmapSection = (): Raw => ({
  blockType: 'roadmap',
  statuses: ['shipped', 'in-progress', 'next', 'later'],
  app: 'all',
  groups: [
    { status: 'shipped', badge: 'Shipped' },
    { status: 'next', badge: 'Next' },
    { status: 'later', badge: 'Exploring' },
  ],
})

