import { lexicalText } from '../lexicalText'
import { readTable } from './table'
import type { PostSection } from './types'

// A post's sections as words: for the read time, search and summaries (sectionsText), its
// questions for FAQPage data (sectionsFaqs) and as HTML for a feed (./feed.ts). Plain modules, so
// server code anywhere can use them.

type Loose = { blockType?: string; [key: string]: unknown }

/** The plain words of each section, in order (pictures' captions included) */
export const sectionsText = (sections: unknown[] | null | undefined): string =>
  (sections ?? [])
    .map((raw) => {
      const s = raw as PostSection & Loose
      switch (s.blockType) {
        case 'postText':
          return lexicalText(s.content)
        case 'postChapter':
          return [s.label, s.heading, s.intro].filter(Boolean).join('\n')
        case 'postKeyLine':
          return [s.text, s.note].filter(Boolean).join('\n')
        case 'postCallout':
          return [s.heading, lexicalText(s.text)].filter(Boolean).join('\n')
        case 'postColumns':
          return [s.heading, ...(s.columns ?? []).flatMap((c) => [c.heading, lexicalText(c.text)])]
            .filter(Boolean)
            .join('\n')
        case 'postChecklist':
          return [
            s.heading,
            ...(s.lists ?? []).flatMap((l) => [
              l.heading,
              ...(l.items ?? []).flatMap((i) => [i.title, i.text]),
            ]),
          ]
            .filter(Boolean)
            .join('\n')
        case 'postSteps':
          return [
            s.heading,
            ...(s.steps ?? []).flatMap((step) => [step.when, step.title, step.text]),
          ]
            .filter(Boolean)
            .join('\n')
        case 'postQuote':
          return [s.quote, s.name, s.role].filter(Boolean).join('\n')
        case 'postPicture':
        case 'postBeforeAfter':
          return s.caption ?? ''
        case 'postPictureText':
          return [s.heading, lexicalText(s.text)].filter(Boolean).join('\n')
        case 'postGallery':
          return [s.heading, ...(s.images ?? []).map((i) => i.caption)].filter(Boolean).join('\n')
        case 'postVideo':
          return [s.title, s.caption].filter(Boolean).join('\n')
        case 'postTable':
          return [s.heading, ...readTable(s.table).map((row) => row.join(' ')), s.caption]
            .filter(Boolean)
            .join('\n')
        case 'postNumbers':
          return [s.heading, ...(s.figures ?? []).map((f) => `${f.value} ${f.label}`)]
            .filter(Boolean)
            .join('\n')
        case 'postCta':
          return [s.heading, s.text].filter(Boolean).join('\n')
        case 'postFaqs':
          return [
            s.heading,
            ...(s.questions ?? []).flatMap((q) => [q.question, lexicalText(q.answer)]),
          ]
            .filter(Boolean)
            .join('\n')
        case 'postCards':
        case 'postForm':
          return [(s as Loose).heading as string | undefined].filter(Boolean).join('\n')
        default:
          return ''
      }
    })
    .filter(Boolean)
    .join('\n\n')

/** "5 min read", from the excerpt and the sections at about 200 words a minute */
export const readingMinutes = (sections: unknown[] | null | undefined, excerpt?: string | null) => {
  const words = `${excerpt ?? ''} ${sectionsText(sections)}`.split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}

/** Every question in the post's Questions and answers sections, for FAQPage data */
export const sectionsFaqs = (sections: unknown[] | null | undefined) =>
  (sections ?? []).flatMap((raw) => {
    const s = raw as PostSection
    if (s.blockType !== 'postFaqs') return []
    return (s.questions ?? []).flatMap((q) => {
      const answer = lexicalText(q.answer)
      return q.question?.trim() && answer ? [{ question: q.question.trim(), answer }] : []
    })
  })

/** The post's FAQPage structured data, or null when it has no questions */
export const sectionsFaqSchema = (sections: unknown[] | null | undefined) => {
  const entries = sectionsFaqs(sections)
  return entries.length
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: entries.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer },
        })),
      }
    : null
}

const slugify = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)

/** Each chapter's number and anchor, in order */
export const chaptersOf = (sections: unknown[] | null | undefined) => {
  const used = new Set<string>()
  return (sections ?? []).flatMap((raw) => {
    const s = raw as PostSection
    if (s.blockType !== 'postChapter' || !s.heading?.trim()) return []
    let anchor = `chapter-${slugify(s.heading) || 'part'}`
    for (let n = 2; used.has(anchor); n++) anchor = `chapter-${slugify(s.heading)}-${n}`
    used.add(anchor)
    return [{ id: s.id ?? anchor, heading: s.heading.trim(), label: s.label, anchor, section: s }]
  })
}
