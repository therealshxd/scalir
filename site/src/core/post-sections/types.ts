import type { DefaultTypedEditorState } from '@payloadcms/richtext-lexical'

import type { Media } from '@/payload-types'

// The sections as ./blocks.ts stores them, typed here rather than from each site's generated types,
// so the core compiles in a site that hasn't wired post sections in yet.

export type Upload = Media | number | null | undefined
export type Rich = DefaultTypedEditorState | null | undefined

/** A section link (./link.ts): a page on the site or a typed address */
export type SectionLink = {
  label?: string | null
  type?: 'internal' | 'custom' | null
  reference?: { relationTo: string; value: unknown } | null
  url?: string | null
  newTab?: boolean | null
}

type Base = { id?: string | null; blockName?: string | null }

export type PostTextSection = Base & { blockType: 'postText'; content?: Rich }
export type PostChapterSection = Base & {
  blockType: 'postChapter'
  label?: string | null
  heading: string
  intro?: string | null
}
export type PostKeyLineSection = Base & {
  blockType: 'postKeyLine'
  text: string
  note?: string | null
}
export type PostCalloutSection = Base & {
  blockType: 'postCallout'
  kind?: 'tip' | 'note' | 'warning' | 'important' | null
  heading?: string | null
  text?: Rich
}
export type PostColumnsSection = Base & {
  blockType: 'postColumns'
  heading?: string | null
  columns?: { id?: string | null; image?: Upload; heading?: string | null; text?: Rich }[] | null
}
export type PostChecklistSection = Base & {
  blockType: 'postChecklist'
  heading?: string | null
  lists?:
    | {
        id?: string | null
        heading?: string | null
        mark?: 'tick' | 'cross' | 'number' | 'dot' | null
        items?: { id?: string | null; title: string; text?: string | null }[] | null
      }[]
    | null
}
export type PostStepsSection = Base & {
  blockType: 'postSteps'
  heading?: string | null
  style?: 'steps' | 'timeline' | null
  steps?: { id?: string | null; when?: string | null; title: string; text?: string | null }[] | null
}
export type PostQuoteSection = Base & {
  blockType: 'postQuote'
  quote: string
  name?: string | null
  role?: string | null
  photo?: Upload
}
export type PostPictureSection = Base & {
  blockType: 'postPicture'
  image: Upload
  width?: 'text' | 'full' | null
  caption?: string | null
}
export type PostPictureTextSection = Base & {
  blockType: 'postPictureText'
  image: Upload
  side?: 'left' | 'right' | null
  heading?: string | null
  text?: Rich
  link?: SectionLink | null
}
export type PostGallerySection = Base & {
  blockType: 'postGallery'
  heading?: string | null
  columns?: '2' | '3' | '4' | null
  images?: { id?: string | null; image: Upload; caption?: string | null }[] | null
}
export type PostBeforeAfterSection = Base & {
  blockType: 'postBeforeAfter'
  before: Upload
  after: Upload
  display?: 'slider' | 'side' | null
  beforeLabel?: string | null
  afterLabel?: string | null
  caption?: string | null
}
export type PostVideoSection = Base & {
  blockType: 'postVideo'
  source?: 'youtube' | 'upload' | null
  url?: string | null
  file?: Upload
  poster?: Upload
  title?: string | null
  caption?: string | null
}
export type PostTableSection = Base & {
  blockType: 'postTable'
  heading?: string | null
  table?: unknown
  headerRow?: boolean | null
  headerColumn?: boolean | null
  highlight?: number | null
  caption?: string | null
}
export type PostNumbersSection = Base & {
  blockType: 'postNumbers'
  heading?: string | null
  figures?: { id?: string | null; value: string; label: string; note?: string | null }[] | null
}
export type PostCtaSection = Base & {
  blockType: 'postCta'
  style?: 'band' | 'card' | 'dark' | null
  heading: string
  text?: string | null
  link?: SectionLink | null
  secondLink?: SectionLink | null
}
export type PostCardsSection = Base & {
  blockType: 'postCards'
  heading?: string | null
  items?: { relationTo: string; value: unknown }[] | null
}
export type PostFaqsSection = Base & {
  blockType: 'postFaqs'
  heading?: string | null
  questions?: { id?: string | null; question: string; answer?: Rich }[] | null
}
export type PostFormSection = Base & {
  blockType: 'postForm'
  kind?: 'form' | 'signUp' | null
  heading?: string | null
  text?: string | null
  button?: string | null
  form?: unknown
}

export type PostSection =
  | PostTextSection
  | PostChapterSection
  | PostKeyLineSection
  | PostCalloutSection
  | PostColumnsSection
  | PostChecklistSection
  | PostStepsSection
  | PostQuoteSection
  | PostPictureSection
  | PostPictureTextSection
  | PostGallerySection
  | PostBeforeAfterSection
  | PostVideoSection
  | PostTableSection
  | PostNumbersSection
  | PostCtaSection
  | PostCardsSection
  | PostFaqsSection
  | PostFormSection

export type PostSectionType = PostSection['blockType']
