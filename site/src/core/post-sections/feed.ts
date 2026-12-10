import {
  convertLexicalToHTML,
  type HTMLConvertersFunction,
} from '@payloadcms/richtext-lexical/html'

import { publicCollections } from '@/core.content'
import type { Media } from '@/payload-types'

import { pathIn, type AnyDoc } from '../seo/content'
import { sectionHref } from './link'
import { readTable } from './table'
import type * as T from './types'

// A post's sections as plain HTML for a feed reader (a news feed's content:encoded): words,
// lists, tables and pictures with full addresses, links as links. Nothing interactive: a gallery
// is its pictures, a before and after both pictures, a form a link to the post.

type Options = {
  /** The site's rich text converters for feeds (links and uploads with full addresses) */
  converters: HTMLConvertersFunction
  /** A path on the site as a full address */
  absolute: (path: string) => string
  escape: (text: string) => string
  /** The post's own address, for what a feed can't show (forms, sign-ups, videos) */
  postUrl: string
  /** A site's own HTML for its extra sections (by slug), or nothing */
  extra?: (section: Record<string, unknown>) => string
}

const media = (value: unknown) => (value && typeof value === 'object' ? (value as Media) : null)

export function sectionsHtml(sections: unknown[] | null | undefined, options: Options): string {
  const { converters, absolute, escape, postUrl } = options
  const rich = (data: unknown) =>
    data ? convertLexicalToHTML({ converters, data: data as never }) : ''
  const img = (value: unknown, caption?: string | null) => {
    const m = media(value)
    if (!m?.url) return ''
    const sizes = m.sizes as Record<string, { url?: string | null } | undefined> | undefined
    const src = absolute(sizes?.large?.url ?? m.url)
    const picture = `<img src="${escape(src)}" alt="${escape(m.alt ?? '')}"/>`
    return caption
      ? `<figure>${picture}<figcaption>${escape(caption)}</figcaption></figure>`
      : `<p>${picture}</p>`
  }
  const h = (text?: string | null, level = 2) =>
    text?.trim() ? `<h${level}>${escape(text.trim())}</h${level}>` : ''
  const p = (text?: string | null) => (text?.trim() ? `<p>${escape(text.trim())}</p>` : '')
  const a = (href: string | null, label?: string | null) =>
    href && label
      ? `<p><a href="${escape(/^[a-z]+:/i.test(href) ? href : absolute(href))}">${escape(label)}</a></p>`
      : ''

  return (sections ?? [])
    .map((raw) => {
      const s = raw as T.PostSection
      switch (s.blockType) {
        case 'postText':
          return rich(s.content)
        case 'postChapter':
          return h(s.heading) + p(s.intro)
        case 'postKeyLine':
          return `<blockquote>${p(s.text)}</blockquote>` + p(s.note)
        case 'postCallout':
          return `<blockquote>${h(s.heading, 3)}${rich(s.text)}</blockquote>`
        case 'postColumns':
          return (
            h(s.heading) +
            (s.columns ?? []).map((c) => img(c.image) + h(c.heading, 3) + rich(c.text)).join('')
          )
        case 'postChecklist':
          return (
            h(s.heading) +
            (s.lists ?? [])
              .map((l) => {
                const tag = l.mark === 'number' ? 'ol' : 'ul'
                const items = (l.items ?? [])
                  .map(
                    (i) =>
                      `<li><strong>${escape(i.title)}</strong>${i.text ? ` ${escape(i.text)}` : ''}</li>`,
                  )
                  .join('')
                return h(l.heading, 3) + `<${tag}>${items}</${tag}>`
              })
              .join('')
          )
        case 'postSteps':
          return (
            h(s.heading) +
            `<ol>${(s.steps ?? [])
              .map(
                (step) =>
                  `<li>${step.when ? `${escape(step.when)}: ` : ''}<strong>${escape(step.title)}</strong>${step.text ? ` ${escape(step.text)}` : ''}</li>`,
              )
              .join('')}</ol>`
          )
        case 'postQuote':
          return `<blockquote>${p(`“${s.quote}”`)}${p([s.name, s.role].filter(Boolean).join(', '))}</blockquote>`
        case 'postPicture':
          return img(s.image, s.caption)
        case 'postPictureText':
          return img(s.image) + h(s.heading) + rich(s.text) + a(sectionHref(s.link), s.link?.label)
        case 'postGallery':
          return h(s.heading) + (s.images ?? []).map((i) => img(i.image, i.caption)).join('')
        case 'postBeforeAfter':
          return img(s.before, s.beforeLabel) + img(s.after, s.afterLabel) + p(s.caption)
        case 'postVideo':
          return a(s.source === 'upload' ? postUrl : (s.url ?? null), s.title || 'Watch the video')
        case 'postTable': {
          const rows = readTable(s.table)
          if (!rows.length) return ''
          const head = s.headerRow !== false && rows.length > 1 ? rows[0] : null
          const cell = (tag: string, text: string) =>
            `<${tag}>${escape(text).replace(/\n/g, '<br/>')}</${tag}>`
          return (
            h(s.heading) +
            '<table>' +
            (head ? `<thead><tr>${head.map((c) => cell('th', c)).join('')}</tr></thead>` : '') +
            `<tbody>${(head ? rows.slice(1) : rows).map((r) => `<tr>${r.map((c, i) => cell(s.headerColumn && i === 0 ? 'th' : 'td', c)).join('')}</tr>`).join('')}</tbody>` +
            '</table>' +
            p(s.caption)
          )
        }
        case 'postNumbers':
          return (
            h(s.heading) +
            `<ul>${(s.figures ?? []).map((f) => `<li><strong>${escape(f.value)}</strong> ${escape(f.label)}</li>`).join('')}</ul>`
          )
        case 'postCta':
          return (
            h(s.heading) +
            p(s.text) +
            a(sectionHref(s.link), s.link?.label) +
            a(sectionHref(s.secondLink), s.secondLink?.label)
          )
        case 'postCards':
          return (
            h(s.heading) +
            (s.items ?? [])
              .map((item) => {
                const doc = item && typeof item.value === 'object' ? (item.value as AnyDoc) : null
                return doc && doc._status !== 'draft'
                  ? a(pathIn(publicCollections, item.relationTo, doc), doc.title)
                  : ''
              })
              .join('')
          )
        case 'postFaqs':
          return (
            h(s.heading) +
            (s.questions ?? []).map((q) => h(q.question, 3) + rich(q.answer)).join('')
          )
        case 'postForm':
          return h(s.heading) + p(s.text) + a(postUrl, s.button || 'Open the article')
        default:
          return options.extra?.(raw as Record<string, unknown>) ?? ''
      }
    })
    .join('')
}
