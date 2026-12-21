// The eight landing pages as page sections, built from landing.data.ts (generated from the old
// site's routes.data.js and landing/content.ts).
import { actions, appSection, comparison, crossLinks, factTable, faqSection, pageIntro, steps, text, type AppPreset, type Raw } from './blocks'
import { LANDING, type LandingPage, type LandingSection } from './landing.data'
import { p, rich, ul } from './richText'

const preset = (l: LandingPage): AppPreset => {
  const o = l.preset
  if (!o) return {}
  return {
    ...(o.outputFormat ? { format: o.outputFormat } : {}),
    ...(o.maxDim !== undefined ? (o.maxDim >= 100000 ? { fullSize: true } : { fitWithin: o.maxDim }) : {}),
    ...(o.maxMB !== undefined ? { maxMB: o.maxMB } : {}),
    ...(o.qualityFloor !== undefined ? { qualityFloor: o.qualityFloor } : {}),
  }
}

const section = (s: LandingSection): Raw => {
  switch (s.type) {
    case 'prose':
      return text({
        heading: s.h2,
        subheading: s.sub,
        body: rich(...s.paragraphs.map(p), ...(s.bullets ? [ul(s.bullets)] : [])),
      })
    case 'steps':
      return steps({ heading: s.h2, steps: s.steps })
    case 'factTable':
      return factTable({ heading: s.h2, subheading: s.sub, columns: s.columns, rows: s.rows })
    case 'comparison':
      return comparison({ heading: s.h2, competitor: s.competitor, rows: s.rows, verdict: s.verdict })
    case 'crossLinks':
      return crossLinks({ heading: s.h2, links: s.links })
  }
}

export type LandingSeed = { page: LandingPage; slug: string; layout: Raw[] }

export const landingPages = (): LandingSeed[] =>
  LANDING.map((l) => {
    const sections = l.sections.map(section)
    // The old page's "Try it now — free & private" button sat between the sections and the FAQ
    const last = sections.map((b) => b.blockType).lastIndexOf('text')
    if (last >= 0) Object.assign(sections[last], actions([['Try it now — free & private', '#tool']]))
    return {
      page: l,
      slug: l.path.split('/').pop()!,
      layout: [
        pageIntro(l.h1, l.lead, { headingSize: 'large' }),
        appSection({ ...preset(l), ...(l.note ? { note: l.note } : {}) }),
        ...sections,
        faqSection('Frequently asked questions', [l.id]),
      ],
    }
  })
