import { Check, CircleAlert, Info, Lightbulb, TriangleAlert, X } from 'lucide-react'
import Link from 'next/link'
import React, { Fragment } from 'react'

import { MediaImage } from '@/components/MediaImage'
import RichText from '@/components/RichText'
import { publicCollections } from '@/core.content'
import type { Form, Media } from '@/payload-types'

import { getCachedGlobal } from '../cache'
import { cn } from '../cn'
import { FAQList } from '../faqs/FAQSection'
import { FormRenderer } from '../forms/FormRenderer'
import { SignUpForm } from '../mailing-list/SignUpForm'
import { toPhotoItems } from '../photos/items'
import { defaultSummary, pathIn, type AnyDoc } from '../seo/content'
import { VideoPlayer } from '../video/VideoPlayer'
import { Compare } from './Compare.client'
import { GalleryGrid } from './Gallery.client'
import { sectionHref } from './link'
import { readTable } from './table'
import { chaptersOf } from './text'
import type * as T from './types'

// A post's sections (./blocks.ts), drawn with `ps-*` classes: ./sections.css gives the layout and
// a plain look on `--ps-*` variables, and each site styles them in its design. Headings are h2,
// or h3 inside a chapter. With three chapters or more the post opens with its contents.

type Level = 'h2' | 'h3'
type InnerLevel = Level | 'h4'
/** The level of a heading inside a section that has its own: one below it */
const below = (level: Level): InnerLevel => (level === 'h2' ? 'h3' : 'h4')
type Context = { level: Level; signUpSource?: string; words: Words }

export type PostSectionWords = {
  /** The contents list's label */
  contents: string
  /** Read out for the before and after slider */
  compare: string
  /** A callout box with no heading of its own shows its kind's name */
  tip: string
  note: string
  warning: string
  important: string
  /** Read out on a gallery's picture: {n} and {total} become its place, e.g. 3 and 8 */
  openPicture: string
}
type Words = PostSectionWords

const DEFAULT_WORDS: Words = {
  contents: 'In this article',
  compare: 'Slide to compare before and after',
  tip: 'Tip',
  note: 'Note',
  warning: 'Warning',
  important: 'Important',
  openPicture: 'Open picture {n} of {total} full screen',
}

/** A site's own drawing of a section kind, in place of the core's */
export type SectionOverride = (
  section: Record<string, unknown>,
  context: { level: Level },
) => React.ReactNode

const media = (value: unknown) => (value && typeof value === 'object' ? (value as Media) : null)

export async function PostSections({
  sections,
  signUpSource,
  overrides,
  words: given,
  className,
}: {
  sections: unknown[] | null | undefined
  /** The mailing list source for a sign-up in a post (as given to postSectionBlocks) */
  signUpSource?: string
  /** A site's own drawing for some section kinds (by slug), e.g. its own call to action */
  overrides?: Partial<Record<T.PostSectionType | string, SectionOverride>>
  /** Site settings' `postSectionWords` (./field.ts); empty words fall back to the defaults */
  words?: Partial<Record<keyof Words, string | null>> | null
  className?: string
}) {
  const list = (sections ?? []) as (T.PostSection & { blockType: string })[]
  if (!list.length) return null
  const words = Object.fromEntries(
    (Object.keys(DEFAULT_WORDS) as (keyof Words)[]).map((key) => [
      key,
      given?.[key]?.trim() || DEFAULT_WORDS[key],
    ]),
  ) as Words
  const chapters = chaptersOf(list)
  // Each chapter's number and anchor, found by the section itself
  const byId = new Map<unknown, (typeof chapters)[number] & { number: number }>(
    chapters.map((c, i) => [c.section, { ...c, number: i + 1 }]),
  )
  // Sections after the first chapter belong to a chapter: their headings are h3
  const firstChapter = list.findIndex((s) => byId.has(s))

  return (
    <div className={cn('ps-article', className)}>
      {chapters.length >= 3 && (
        <nav aria-label={words.contents} className="ps-contents">
          <p className="ps-contents__label">{words.contents}</p>
          <ol>
            {chapters.map((chapter, i) => (
              <li key={chapter.anchor}>
                <a href={`#${chapter.anchor}`}>
                  <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  {chapter.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
      {list.map((section, index) => {
        const chapter = section.blockType === 'postChapter' ? byId.get(section) : undefined
        const level: Level = firstChapter >= 0 && index > firstChapter ? 'h3' : 'h2'
        const context: Context = { level, signUpSource, words }
        const own = overrides?.[section.blockType]
        const body = own ? (
          own(section as unknown as Record<string, unknown>, { level: context.level })
        ) : chapter ? (
          <Chapter
            {...(section as T.PostChapterSection)}
            anchor={chapter.anchor}
            number={chapter.number}
          />
        ) : (
          drawSection(section, context)
        )
        if (!body) return null
        return (
          <div
            className={cn('ps', `ps--${section.blockType}`)}
            data-section={section.blockType}
            key={section.id ?? index}
          >
            {body}
          </div>
        )
      })}
    </div>
  )
}

function drawSection(section: T.PostSection, context: Context): React.ReactNode {
  switch (section.blockType) {
    case 'postText':
      return section.content ? (
        <RichText className="ps-text" data={section.content} imageSizes={TEXT_SIZES} />
      ) : null
    case 'postKeyLine':
      return <KeyLine {...section} />
    case 'postCallout':
      return <Callout {...section} context={context} />
    case 'postColumns':
      return <Columns {...section} context={context} />
    case 'postChecklist':
      return <Checklist {...section} context={context} />
    case 'postSteps':
      return <Steps {...section} context={context} />
    case 'postQuote':
      return <Quote {...section} />
    case 'postPicture':
      return <Picture {...section} />
    case 'postPictureText':
      return <PictureText {...section} context={context} />
    case 'postGallery':
      return <Gallery {...section} context={context} />
    case 'postBeforeAfter':
      return <BeforeAfter {...section} context={context} />
    case 'postVideo':
      return <VideoSection {...section} />
    case 'postTable':
      return <Table {...section} context={context} />
    case 'postNumbers':
      return <Numbers {...section} context={context} />
    case 'postCta':
      return <Cta {...section} context={context} />
    case 'postCards':
      return <Cards {...section} context={context} />
    case 'postFaqs':
      return <Faqs {...section} context={context} />
    case 'postForm':
      return <FormSection {...section} context={context} />
    default:
      return null
  }
}

/** The article column is about 45rem wide; pictures across the article up to about 64rem */
const TEXT_SIZES = '(min-width: 48rem) 45rem, 100vw'
const FULL_SIZES = '(min-width: 64rem) 64rem, 100vw'

function Heading({
  text,
  level,
  className,
}: {
  text?: string | null
  level: InnerLevel
  className?: string
}) {
  if (!text?.trim()) return null
  const Tag = level
  return <Tag className={cn('ps-heading', className)}>{text}</Tag>
}

function Chapter({
  label,
  heading,
  intro,
  anchor,
  number,
}: T.PostChapterSection & { anchor: string; number: number }) {
  return (
    <header className="ps-chapter" id={anchor}>
      <p className="ps-chapter__label">
        <span>{String(number).padStart(2, '0')}</span>
        {label?.trim() ? ` / ${label.trim()}` : ''}
      </p>
      <h2 className="ps-chapter__heading">{heading}</h2>
      {intro && <p className="ps-chapter__intro">{intro}</p>}
    </header>
  )
}

function KeyLine({ text, note }: T.PostKeyLineSection) {
  if (!text?.trim()) return null
  return (
    <div className="ps-key">
      <p className="ps-key__line">{text}</p>
      {note && <p className="ps-key__note">{note}</p>}
    </div>
  )
}

const CALLOUTS = {
  tip: Lightbulb,
  note: Info,
  warning: TriangleAlert,
  important: CircleAlert,
} as const

function Callout({ kind, heading, text, context }: T.PostCalloutSection & { context: Context }) {
  const which = kind && kind in CALLOUTS ? kind : 'tip'
  const Icon = CALLOUTS[which]
  const name = context.words[which]
  return (
    <aside aria-label={heading || name} className={cn('ps-callout', `ps-callout--${which}`)}>
      <span aria-hidden="true" className="ps-callout__icon">
        <Icon size={20} strokeWidth={2.25} />
      </span>
      <div className="ps-callout__body">
        {heading ? (
          <Heading className="ps-callout__heading" level={context.level} text={heading} />
        ) : (
          <p className="ps-callout__heading">{name}</p>
        )}
        {text && <RichText className="ps-callout__text" data={text} />}
      </div>
    </aside>
  )
}

function Columns({ heading, columns, context }: T.PostColumnsSection & { context: Context }) {
  const shown = (columns ?? []).filter((c) => c.heading || c.text || media(c.image))
  if (!shown.length) return null
  const inner: InnerLevel = heading ? below(context.level) : context.level
  return (
    <>
      <Heading level={context.level} text={heading} />
      <div className={cn('ps-columns', `ps-columns--${shown.length}`)}>
        {shown.map((column, i) => (
          <div className="ps-columns__item" key={column.id ?? i}>
            {media(column.image) && (
              <MediaImage
                className="ps-columns__image"
                resource={media(column.image)}
                sizes={`(min-width: 48rem) ${Math.round(45 / shown.length)}rem, 100vw`}
              />
            )}
            <Heading className="ps-columns__heading" level={inner} text={column.heading} />
            {column.text && <RichText className="ps-columns__text" data={column.text} />}
          </div>
        ))}
      </div>
    </>
  )
}

function Checklist({ heading, lists, context }: T.PostChecklistSection & { context: Context }) {
  const shown = (lists ?? []).filter((l) => l.items?.length)
  if (!shown.length) return null
  const inner: InnerLevel = heading ? below(context.level) : context.level
  return (
    <>
      <Heading level={context.level} text={heading} />
      <div className={cn('ps-checklist', shown.length > 1 && 'ps-checklist--pair')}>
        {shown.map((list, i) => {
          const mark = list.mark ?? 'tick'
          const Tag = mark === 'number' ? 'ol' : 'ul'
          return (
            <div
              className={cn('ps-checklist__list', `ps-checklist__list--${mark}`)}
              key={list.id ?? i}
            >
              <Heading className="ps-checklist__heading" level={inner} text={list.heading} />
              <Tag>
                {(list.items ?? []).map((item, n) => (
                  <li key={item.id ?? n}>
                    <span aria-hidden="true" className="ps-checklist__mark">
                      {mark === 'number' ? (
                        String(n + 1)
                      ) : mark === 'tick' ? (
                        <Check size={14} strokeWidth={3} />
                      ) : mark === 'cross' ? (
                        <X size={14} strokeWidth={3} />
                      ) : null}
                    </span>
                    <span className="ps-checklist__words">
                      <strong>{item.title}</strong>
                      {item.text && <span>{item.text}</span>}
                    </span>
                  </li>
                ))}
              </Tag>
            </div>
          )
        })}
      </div>
    </>
  )
}

function Steps({ heading, style, steps, context }: T.PostStepsSection & { context: Context }) {
  if (!steps?.length) return null
  const timeline = style === 'timeline'
  return (
    <>
      <Heading level={context.level} text={heading} />
      <ol className={cn('ps-steps', timeline && 'ps-steps--timeline')}>
        {steps.map((step, i) => (
          <li key={step.id ?? i}>
            <span aria-hidden="true" className="ps-steps__number">
              {String(i + 1).padStart(2, '0')}
            </span>
            <div>
              {timeline && step.when && <p className="ps-steps__when">{step.when}</p>}
              <p className="ps-steps__title">{step.title}</p>
              {step.text && <p className="ps-steps__text">{step.text}</p>}
            </div>
          </li>
        ))}
      </ol>
    </>
  )
}

function Quote({ quote, name, role, photo }: T.PostQuoteSection) {
  if (!quote?.trim()) return null
  const who = [name, role].filter(Boolean).join(', ')
  return (
    <figure className="ps-quote">
      <blockquote className="ps-quote__words">
        <p>“{quote.trim()}”</p>
      </blockquote>
      {(who || media(photo)) && (
        <figcaption className="ps-quote__who">
          {media(photo) && (
            <MediaImage alt="" className="ps-quote__photo" resource={media(photo)} sizes="4rem" />
          )}
          {who && <span>{who}</span>}
        </figcaption>
      )}
    </figure>
  )
}

function Picture({ image, width, caption }: T.PostPictureSection) {
  const picture = media(image)
  if (!picture) return null
  return (
    <figure className={cn('ps-picture', width === 'full' && 'ps-picture--full')}>
      <MediaImage
        className="ps-picture__image"
        resource={picture}
        sizes={width === 'full' ? FULL_SIZES : TEXT_SIZES}
      />
      {caption && <figcaption className="ps-caption">{caption}</figcaption>}
    </figure>
  )
}

function PictureText({
  image,
  side,
  heading,
  text,
  link,
  context,
}: T.PostPictureTextSection & { context: Context }) {
  const picture = media(image)
  const href = sectionHref(link)
  return (
    <div className={cn('ps-split', side === 'right' && 'ps-split--right')}>
      {picture && (
        <MediaImage
          className="ps-split__image"
          resource={picture}
          sizes="(min-width: 48rem) 22rem, 100vw"
        />
      )}
      <div className="ps-split__body">
        <Heading level={context.level} text={heading} />
        {text && <RichText className="ps-split__text" data={text} />}
        {href && <Button href={href} label={link!.label!} newTab={link!.newTab} />}
      </div>
    </div>
  )
}

function Gallery({
  heading,
  columns,
  images,
  context,
}: T.PostGallerySection & { context: Context }) {
  const pairs = (images ?? []).flatMap((item) => {
    const [photo] = toPhotoItems([media(item.image)])
    return photo ? [{ photo, caption: item.caption?.trim() || null }] : []
  })
  if (!pairs.length) return null
  return (
    <div className="ps-gallery">
      <Heading level={context.level} text={heading} />
      <GalleryGrid
        captions={pairs.map((p) => p.caption)}
        openLabel={context.words.openPicture}
        columns={columns ?? '3'}
        items={pairs.map((p) => p.photo)}
      />
    </div>
  )
}

function BeforeAfter({
  before,
  after,
  display,
  beforeLabel,
  afterLabel,
  caption,
  context,
}: T.PostBeforeAfterSection & { context: Context }) {
  const one = media(before)
  const two = media(after)
  if (!one || !two) return null
  const labels = {
    before: beforeLabel || 'Before',
    after: afterLabel || 'After',
    compare: context.words.compare,
  }
  return (
    <figure className="ps-before-after">
      {display === 'side' ? (
        <div className="ps-side">
          {(
            [
              [labels.before, one],
              [labels.after, two],
            ] as const
          ).map(([label, picture]) => (
            <div className="ps-side__item" key={label}>
              <p className="ps-tag">{label}</p>
              <MediaImage
                className="ps-side__image"
                resource={picture}
                sizes="(min-width: 48rem) 22rem, 50vw"
              />
            </div>
          ))}
        </div>
      ) : (
        <div
          className="ps-compare__frame"
          style={
            {
              aspectRatio: two.width && two.height ? `${two.width} / ${two.height}` : '16 / 10',
              '--ratio': two.width && two.height ? two.width / two.height : 1.6,
            } as React.CSSProperties
          }
        >
          <Compare
            after={
              <MediaImage className="ps-compare__image" fill resource={two} sizes={TEXT_SIZES} />
            }
            before={
              <MediaImage className="ps-compare__image" fill resource={one} sizes={TEXT_SIZES} />
            }
            labels={labels}
          />
        </div>
      )}
      {caption && <figcaption className="ps-caption">{caption}</figcaption>}
    </figure>
  )
}

function VideoSection({ source, url, file, poster, title, caption }: T.PostVideoSection) {
  return (
    <figure className="ps-video">
      <VideoPlayer
        video={{
          source: source ?? 'youtube',
          url,
          file: media(file) ?? (typeof file === 'number' ? file : null),
          poster: media(poster) ?? (typeof poster === 'number' ? poster : null),
          title: title || '',
        }}
      />
      {caption && <figcaption className="ps-caption">{caption}</figcaption>}
    </figure>
  )
}

function Table({
  heading,
  table,
  headerRow,
  headerColumn,
  highlight,
  caption,
  context,
}: T.PostTableSection & { context: Context }) {
  const rows = readTable(table)
  if (!rows.length) return null
  const head = headerRow !== false && rows.length > 1 ? rows[0] : null
  const body = head ? rows.slice(1) : rows
  const lit = (c: number) => (highlight && highlight - 1 === c ? 'ps-table__lit' : undefined)
  const lines = (text: string) =>
    text.split('\n').map((line, i, all) => (
      <Fragment key={i}>
        {line}
        {i < all.length - 1 && <br />}
      </Fragment>
    ))
  return (
    <>
      <Heading level={context.level} text={heading} />
      {/* With a heading row, each row becomes a card on a phone (its cells labelled with their
          column's heading); without one, a wide table scrolls sideways, and the keyboard can
          reach and scroll it */}
      <figure className={cn('ps-table', head && 'ps-table--stack')}>
        <div
          aria-label={heading || caption || 'Table'}
          className="ps-table__scroll"
          role="region"
          tabIndex={0}
        >
          {/* The roles keep it a table for screen readers when a phone stacks it (Safari drops a
              table's own meaning once its rows are display: block) */}
          <table role={head ? 'table' : undefined}>
            {head && (
              <thead role="rowgroup">
                <tr role="row">
                  {head.map((cell, c) => (
                    <th className={lit(c)} key={c} role="columnheader" scope="col">
                      {lines(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody role={head ? 'rowgroup' : undefined}>
              {body.map((row, r) => (
                <tr key={r} role={head ? 'row' : undefined}>
                  {row.map((cell, c) =>
                    headerColumn && c === 0 ? (
                      <th
                        className={lit(c)}
                        key={c}
                        role={head ? 'rowheader' : undefined}
                        scope="row"
                      >
                        {lines(cell)}
                      </th>
                    ) : (
                      <td
                        className={lit(c)}
                        data-label={head?.[c] || undefined}
                        key={c}
                        role={head ? 'cell' : undefined}
                      >
                        {lines(cell)}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {caption && <figcaption className="ps-caption">{caption}</figcaption>}
      </figure>
    </>
  )
}

function Numbers({ heading, figures, context }: T.PostNumbersSection & { context: Context }) {
  const shown = (figures ?? []).filter((f) => f.value?.trim() && f.label?.trim())
  if (!shown.length) return null
  return (
    <>
      <Heading level={context.level} text={heading} />
      <dl className={cn('ps-numbers', `ps-numbers--${shown.length}`)}>
        {shown.map((figure, i) => (
          <div className="ps-numbers__item" key={figure.id ?? i}>
            <dt className="ps-numbers__label">{figure.label}</dt>
            <dd className="ps-numbers__value">{figure.value}</dd>
            {figure.note && <dd className="ps-numbers__note">{figure.note}</dd>}
          </div>
        ))}
      </dl>
    </>
  )
}

function Button({
  href,
  label,
  newTab,
  secondary,
}: {
  href: string
  label: string
  newTab?: boolean | null
  secondary?: boolean
}) {
  const className = cn('ps-button', secondary && 'ps-button--secondary')
  const external = /^[a-z]+:/i.test(href)
  return external || newTab ? (
    <a
      className={className}
      href={href}
      {...(newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
    >
      {label}
    </a>
  ) : (
    <Link className={className} href={href}>
      {label}
    </Link>
  )
}

function Cta({
  style,
  heading,
  text,
  link,
  secondLink,
  context,
}: T.PostCtaSection & { context: Context }) {
  if (!heading?.trim()) return null
  const first = sectionHref(link)
  const second = sectionHref(secondLink)
  return (
    <div className={cn('ps-cta', `ps-cta--${style ?? 'band'}`)}>
      <div className="ps-cta__words">
        <Heading className="ps-cta__heading" level={context.level} text={heading} />
        {text && <p className="ps-cta__text">{text}</p>}
      </div>
      {(first || second) && (
        <div className="ps-cta__buttons">
          {first && <Button href={first} label={link!.label!} newTab={link!.newTab} />}
          {second && (
            <Button
              href={second}
              label={secondLink!.label!}
              newTab={secondLink!.newTab}
              secondary
            />
          )}
        </div>
      )}
    </div>
  )
}

/** The picture a page is shown with on a card: its own, else its sharing picture */
const cardImage = (doc: AnyDoc) =>
  media(doc.heroImage) ?? media(doc.image) ?? media(doc.featuredImage) ?? media(doc.meta?.image)

function Cards({ heading, items, context }: T.PostCardsSection & { context: Context }) {
  const cards = (items ?? []).flatMap((item) => {
    const doc = item && typeof item.value === 'object' ? (item.value as AnyDoc | null) : null
    if (!doc || doc._status === 'draft') return []
    const href = pathIn(publicCollections, item.relationTo, doc)
    const title = (doc.title ?? doc.name) as string | undefined
    return href && title
      ? [
          {
            id: `${item.relationTo}-${doc.id}`,
            href,
            title,
            summary: defaultSummary(doc),
            image: cardImage(doc),
          },
        ]
      : []
  })
  if (!cards.length) return null
  const inner: InnerLevel = heading ? below(context.level) : context.level
  const Title = inner
  return (
    <>
      <Heading level={context.level} text={heading} />
      <ul className={cn('ps-cards', `ps-cards--${cards.length}`)}>
        {cards.map((card) => (
          <li className="ps-card" key={card.id}>
            {card.image && (
              <MediaImage
                alt=""
                className="ps-card__image"
                resource={card.image}
                sizes="(min-width: 48rem) 15rem, 100vw"
              />
            )}
            <div className="ps-card__body">
              <Title className="ps-card__title">
                <Link className="ps-card__link" href={card.href}>
                  {card.title}
                </Link>
              </Title>
              {card.summary && <p className="ps-card__summary">{card.summary}</p>}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

async function Faqs({ heading, questions, context }: T.PostFaqsSection & { context: Context }) {
  const items = (questions ?? []).flatMap((q, i) =>
    q.question?.trim() && q.answer
      ? [{ id: q.id ?? i, question: q.question.trim(), answer: q.answer }]
      : [],
  )
  if (!items.length) return null
  return (
    <div className="ps-faqs">
      <Heading level={context.level} text={heading} />
      <FAQList headingLevel={heading ? below(context.level) : context.level} items={items} />
    </div>
  )
}

async function FormSection({
  kind,
  heading,
  text,
  button,
  form,
  context,
}: T.PostFormSection & { context: Context }) {
  const signUp = kind === 'signUp' && context.signUpSource
  const chosen = form && typeof form === 'object' ? (form as Form) : null
  if (!signUp && !chosen) return null
  const settings = signUp ? await getCachedGlobal('site-settings')() : null
  return (
    <div className="ps-form">
      <Heading level={context.level} text={heading} />
      {text && <p className="ps-form__text">{text}</p>}
      {signUp && settings ? (
        <SignUpForm
          button={button || 'Sign up'}
          mailingList={settings.mailingList}
          source={context.signUpSource!}
        />
      ) : (
        chosen && <FormRenderer form={chosen} />
      )}
    </div>
  )
}
