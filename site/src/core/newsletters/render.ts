import type { SerializedLinkNode, SerializedUploadNode } from '@payloadcms/richtext-lexical'
import {
  convertLexicalToHTML,
  type HTMLConvertersFunction,
  LinkHTMLConverter,
} from '@payloadcms/richtext-lexical/html'
import type { CollectionSlug, Payload } from 'payload'

import { publicCollections } from '@/core.content'
import { drawNewsletterSection } from '@/core.newsletters'
import type { Media } from '@/payload-types'

import { getEmailDesign } from '../email/design'
import {
  emailButton,
  emailDivider,
  type EmailDesign,
  escapeHTML,
  footerLink,
  renderEmail,
} from '../email/template'
import { pathIn } from '../seo/content'
import { getServerSideURL } from '../url'
import type { NewsletterDoc, NewsletterSectionData, NewsletterWording } from './types'

// A newsletter in the email design (src/core/email/template.ts): its ticked sections, then the
// footer with why they're getting it and Resend's unsubscribe link. Server only: what sections
// show (events, posts, products) is read as the email is drawn. The core draws its own sections;
// each site draws its own with drawNewsletterSection (src/core.newsletters.ts), using the helpers
// in `NewsletterContext`.

/** Resend's tags, filled per person when a broadcast goes out */
export const RESEND_UNSUBSCRIBE = '{{{RESEND_UNSUBSCRIBE_URL}}}'
const resendFirstName = (fallback: string) =>
  `{{{contact.first_name|${fallback.replace(/[{}|]/g, '')}}}}`

export type RenderMode =
  /** For Resend: per-person tags left in */
  | { kind: 'broadcast' }
  /** Preview and test emails: a sample name, and the unsubscribe link going to the site's page */
  | { kind: 'sample'; firstName?: string }

export type EmailCard = {
  photo: string | null
  alt: string
  /** A small accent line above the title, e.g. an event's date and venue */
  label?: string
  title: string
  text?: string
  href: string
  button: string
}

/** What a site's own section drawer gets: the design and the pieces sections are made of. */
export type NewsletterContext = {
  payload: Payload
  design: EmailDesign
  /** A full address for a path on this site (or one already full), null for none */
  absolute: (url: string | null | undefined) => string | null
  /** The page of a document in a collection with pages (src/core.content.ts), in full */
  pageOf: (collection: string, doc: unknown) => string
  /** An upload's address at a size sharp on a phone, in full */
  photoUrl: (media: unknown) => string | null
  /** An upload's alt text */
  altOf: (media: unknown) => string
  /** An event, post or product: photo, label, title, a line of text and a button */
  card: (card: EmailCard) => string
  /** A section's heading, if it has one */
  heading: (text: unknown) => string
  /**
   * The items a section picked, as published now, in the order picked (drafts and deleted ones
   * left out). Read again here: a populated relationship can leave out `_status`
   */
  published: <T>(collection: string, picked: unknown, depth?: number) => Promise<T[]>
}

const img = (src: string, alt: string, radius = 8) =>
  `<img src="${escapeHTML(src)}" alt="${escapeHTML(alt)}" width="544" style="display:block;width:100%;max-width:544px;height:auto;border:0;border-radius:${radius}px">`

const asMedia = (media: unknown) =>
  media && typeof media === 'object' ? (media as Partial<Media>) : null

function context(payload: Payload, design: EmailDesign): NewsletterContext {
  const site = getServerSideURL()
  const absolute = (url: string | null | undefined) => {
    const trimmed = url?.trim()
    if (!trimmed) return null
    try {
      const full = new URL(trimmed, site)
      // Only web addresses: a javascript: or data: link never goes into an email
      return full.protocol === 'https:' || full.protocol === 'http:' ? full.toString() : null
    } catch {
      return null
    }
  }
  const photoUrl = (media: unknown) => {
    const m = asMedia(media)
    if (!m?.url) return null
    const sizes = m.sizes as Record<string, { url?: string | null } | undefined> | undefined
    // "medium" (about 900px) if it has one: sharp on a phone without being heavy
    return absolute(sizes?.medium?.url || m.url)
  }
  const eyebrow = (text: string) =>
    `<p class="em-accent" style="margin:14px 0 6px;color:${design.colours.accent};font-size:12px;letter-spacing:2px;text-transform:uppercase">${escapeHTML(text)}</p>`
  return {
    absolute,
    altOf: (media) => asMedia(media)?.alt ?? '',
    card: (c) =>
      `<div style="margin:0 0 28px">${c.photo ? `<a href="${escapeHTML(c.href)}">${img(c.photo, c.alt)}</a>` : ''}${c.label ? eyebrow(c.label) : ''}<h3 style="margin:${c.label ? '0' : '14px'} 0 8px">${escapeHTML(c.title)}</h3>${c.text ? `<p>${escapeHTML(c.text)}</p>` : ''}${emailButton(design, c.href, c.button, { margin: '12px 0 0' })}</div>`,
    design,
    heading: (text) => (typeof text === 'string' && text ? `<h2>${escapeHTML(text)}</h2>` : ''),
    pageOf: (collection, doc) =>
      absolute(pathIn(publicCollections, collection, doc as Parameters<typeof pathIn>[2]) ?? '/') ??
      site,
    payload,
    photoUrl,
    published: async <T>(collection: string, picked: unknown, depth = 1) => {
      const ids = (Array.isArray(picked) ? picked : [])
        .map((item) => (item && typeof item === 'object' ? (item as { id?: unknown }).id : item))
        .filter((id): id is number | string => typeof id === 'number' || typeof id === 'string')
      if (!ids.length) return []
      const { docs } = await payload.find({
        collection: collection as CollectionSlug,
        depth,
        limit: ids.length,
        pagination: false,
        where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }] },
      })
      const byId = new Map(docs.map((doc) => [String(doc.id), doc]))
      return ids.flatMap((id) => byId.get(String(id)) ?? []) as T[]
    },
  }
}

const richText = (data: unknown, ctx: NewsletterContext) => {
  if (!data) return ''
  const converters: HTMLConvertersFunction = ({ defaultConverters }) => ({
    ...defaultConverters,
    ...LinkHTMLConverter({
      internalDocToHref: ({ linkNode }: { linkNode: SerializedLinkNode }) => {
        const { value, relationTo } = linkNode.fields.doc ?? {}
        return ctx.pageOf(String(relationTo), value)
      },
    }),
    upload: ({ node }: { node: SerializedUploadNode }) => {
      const src = ctx.photoUrl(node.value)
      return src ? `<p>${img(src, ctx.altOf(node.value))}</p>` : ''
    },
  })
  // Links typed by hand: a site address made full (an inbox has no site to be relative to), mail
  // and phone links kept, and anything else (javascript:, data:) going nowhere
  return convertLexicalToHTML({ converters, data: data as never }).replace(
    /href="([^"]*)"/g,
    (_, href: string) => {
      const url = href.replace(/&amp;/g, '&')
      if (/^(mailto|tel):/i.test(url)) return `href="${href}"`
      return `href="${escapeHTML(ctx.absolute(url) ?? '#')}"`
    },
  )
}

const text = (value: unknown) => (typeof value === 'string' ? value : '')

/** The core's own sections (./sections.ts); null for a site's. */
function drawCoreSection(section: NewsletterSectionData, ctx: NewsletterContext): string | null {
  const { design } = ctx
  switch (section.blockType) {
    case 'text':
      return richText(section.text, ctx)
    case 'textImage': {
      const photo = ctx.photoUrl(section.image)
      const alt = ctx.altOf(section.image)
      const href = ctx.absolute(text(section.buttonUrl))
      const label = text(section.buttonLabel)
      const words = `${ctx.heading(section.heading)}${richText(section.text, ctx)}${href && label ? emailButton(design, href, label) : ''}`
      if (!photo) return words
      const side = section.imagePosition
      if (side === 'left' || side === 'right') {
        const image = `<td class="em-col" width="50%" valign="top" style="padding:0 ${side === 'left' ? '12px 0 0' : '0 0 12px'}">${img(photo, alt)}</td>`
        const column = `<td class="em-col" width="50%" valign="top" style="padding:0 ${side === 'left' ? '0 0 12px' : '12px 0 0'}">${words}</td>`
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;border-collapse:collapse"><tr>${side === 'left' ? image + column : column + image}</tr></table>`
      }
      return `<div style="margin:0 0 16px">${img(photo, alt)}</div>${words}`
    }
    case 'image': {
      const photo = ctx.photoUrl(section.image)
      if (!photo) return ''
      const picture = img(photo, ctx.altOf(section.image))
      const href = ctx.absolute(text(section.url))
      return `<div style="margin:0 0 16px">${href ? `<a href="${escapeHTML(href)}">${picture}</a>` : picture}</div>`
    }
    case 'button': {
      const href = ctx.absolute(text(section.buttonUrl))
      const label = text(section.buttonLabel)
      if (!href || !label) return ''
      return emailButton(design, href, label, {
        align: section.align === 'center' ? 'center' : undefined,
      })
    }
    case 'divider':
      return emailDivider(design)
    case 'spacer': {
      const px = { large: 48, medium: 28, small: 12 }[text(section.size) || 'medium'] ?? 28
      return `<div style="height:${px}px;line-height:${px}px;font-size:1px">&nbsp;</div>`
    }
    default:
      return null
  }
}

/** Email → Newsletter → Wording, with its defaults until it's saved. */
export const newsletterWording = (email: unknown): NewsletterWording => {
  const w = (email as { newsletter?: { wording?: Partial<NewsletterWording> | null } | null })
    ?.newsletter?.wording
  return {
    nameFallback: w?.nameFallback || 'there',
    unsubscribe: w?.unsubscribe || 'Unsubscribe',
    why: w?.why || 'You’re getting this because you joined our mailing list.',
  }
}

/**
 * The newsletter as a whole email. `newsletter` needs its sections' uploads and relationships
 * populated (depth 2).
 */
export async function renderNewsletter(
  payload: Payload,
  newsletter: NewsletterDoc,
  mode: RenderMode,
) {
  const [design, email] = await Promise.all([
    getEmailDesign(payload),
    payload.findGlobal({ slug: 'email-settings', depth: 0, select: { newsletter: true } as never }),
  ])
  const w = newsletterWording(email)
  const ctx = context(payload, design)
  const parts: string[] = []
  for (const section of newsletter.sections ?? []) {
    if (section.include === false) continue
    parts.push(drawCoreSection(section, ctx) ?? (await drawNewsletterSection(section, ctx)) ?? '')
  }
  const name =
    mode.kind === 'broadcast'
      ? resendFirstName(w.nameFallback)
      : escapeHTML(mode.firstName || w.nameFallback)
  // {firstName} in the editors' text, wherever it ended up (rich text escapes nothing in braces)
  const html = parts.join('').replace(/\{\s*firstName\s*\}/g, name)
  const site = getServerSideURL()
  const unsubscribe = mode.kind === 'broadcast' ? RESEND_UNSUBSCRIBE : `${site}/unsubscribe`
  return renderEmail(design, {
    footer: footerLink(design, unsubscribe, w.unsubscribe),
    footerNote: w.why,
    html,
    preheader:
      newsletter.preheader?.replace(
        /\{\s*firstName\s*\}/g,
        mode.kind === 'broadcast' ? name : mode.firstName || w.nameFallback,
      ) || undefined,
  })
}
