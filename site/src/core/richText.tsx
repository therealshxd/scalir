import type { DefaultNodeTypes, SerializedUploadNode } from '@payloadcms/richtext-lexical'
import type { JSXConverters } from '@payloadcms/richtext-lexical/react'

import type { Media } from '@/payload-types'
import { MediaImage } from '@/components/MediaImage'

import { mediaUrl } from './media'

/** The width a photo in body text shows at, unless the text sits in something narrower. */
export const TEXT_IMAGE_SIZES = '(min-width: 768px) 48rem, 100vw'

/**
 * Images and files in rich text (./editor.ts), for each site's RichText converters: a photo as the
 * site's lazy, responsive image at `imageSizes` (the `sizes` attribute: half the width in a text
 * and image section), any other file as a link to it.
 */
export const uploadConverter = (
  imageSizes = TEXT_IMAGE_SIZES,
): JSXConverters<DefaultNodeTypes>['upload'] =>
  function Upload({ node }: { node: SerializedUploadNode }) {
    const media = typeof node.value === 'object' ? (node.value as unknown as Media) : null
    if (!media?.url) return null
    if (!media.mimeType?.startsWith('image/')) {
      return (
        <a href={mediaUrl(media.url, media.updatedAt)}>{media.filename || media.alt || 'File'}</a>
      )
    }
    // An image Payload couldn't measure (an icon, a camera's raw file) has no size for next/image
    if (!media.width || !media.height) {
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt={media.alt ?? ''}
          className="rich-text-image"
          loading="lazy"
          src={mediaUrl(media.url, media.updatedAt)}
        />
      )
    }
    return <MediaImage className="rich-text-image" resource={media} sizes={imageSizes} />
  }

type TableCellNode = {
  headerState?: number
  colSpan?: number
  rowSpan?: number
  children?: unknown[]
}

/**
 * Tables in rich text (./editor.ts), for each site's RichText converters: plain table markup with
 * classes and no inline styles (Payload's own draws grey borders and padding the site's CSS can't
 * override), in a box that scrolls sideways if a table can't fit (a plain box: a labelled region
 * would make every table a landmark with the same name, and a tab stop where nothing scrolls).
 * Header cells are `th`, with
 * `scope` for a header row (Lexical's headerState 1) or column (2). Styled by each site's
 * `.rich-text-table`.
 */
export const tableConverters: Partial<JSXConverters> = {
  table: ({ node, nodesToJSX }) => (
    <div className="rich-text-table">
      <table>
        <tbody>{nodesToJSX({ nodes: (node as { children: never[] }).children })}</tbody>
      </table>
    </div>
  ),
  tablerow: ({ node, nodesToJSX }) => (
    <tr>{nodesToJSX({ nodes: (node as { children: never[] }).children })}</tr>
  ),
  tablecell: ({ node, nodesToJSX }) => {
    const cell = node as TableCellNode
    const children = nodesToJSX({ nodes: (cell.children ?? []) as never[] })
    const span = {
      colSpan: cell.colSpan && cell.colSpan > 1 ? cell.colSpan : undefined,
      rowSpan: cell.rowSpan && cell.rowSpan > 1 ? cell.rowSpan : undefined,
    }
    if (!cell.headerState) return <td {...span}>{children}</td>
    return (
      <th scope={cell.headerState === 2 ? 'row' : 'col'} {...span}>
        {children}
      </th>
    )
  },
}

/**
 * The same for HTML written outside the page (a news feed): full addresses, as feed readers need
 * them, and the photo at its large size when it has one.
 */
export const uploadToHtml = (
  node: SerializedUploadNode,
  absolute: (path: string) => string,
  escape: (text: string) => string,
) => {
  const media = typeof node.value === 'object' ? (node.value as unknown as Media) : null
  if (!media?.url) return ''
  if (!media.mimeType?.startsWith('image/')) {
    return `<p><a href="${escape(absolute(media.url))}">${escape(media.filename || media.alt || '')}</a></p>`
  }
  const sizes = media.sizes as Record<string, { url?: string | null } | undefined> | undefined
  const src = absolute(sizes?.large?.url ?? media.url)
  return `<p><img src="${escape(src)}" alt="${escape(media.alt ?? '')}"/></p>`
}
