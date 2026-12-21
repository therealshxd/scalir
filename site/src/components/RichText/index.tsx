import {
  DefaultNodeTypes,
  SerializedLinkNode,
  type DefaultTypedEditorState,
} from '@payloadcms/richtext-lexical'
import {
  JSXConvertersFunction,
  LinkJSXConverter,
  RichText as ConvertRichText,
} from '@payloadcms/richtext-lexical/react'

import { tableConverters, uploadConverter } from '@/core/richText'
import { pagePath, type PageFolder } from '@/utilities/pagePath'
import { cn } from '@/utilities/ui'

type NodeTypes = DefaultNodeTypes

const internalDocToHref = ({ linkNode }: { linkNode: SerializedLinkNode }) => {
  const { value, relationTo } = linkNode.fields.doc!
  if (typeof value !== 'object') {
    throw new Error('Expected value to be an object')
  }
  const slug = value.slug as string
  if (relationTo === 'pages') {
    const page = value as { path?: string | null; slug?: string | null; folder?: PageFolder | null }
    return page.path || pagePath(page) || '/'
  }
  if (relationTo === 'jobs') return `/careers/${slug}`
  return `/${relationTo}/${slug}`
}

// Payload's own converters add the editor's alignment and indent; photos draw as the site's lazy,
// responsive images at `imageSizes` (the `sizes` attribute), other files as a link
const jsxConverters =
  (imageSizes?: string): JSXConvertersFunction<NodeTypes> =>
  ({ defaultConverters }) => ({
    ...defaultConverters,
    ...LinkJSXConverter({ internalDocToHref }),
    upload: uploadConverter(imageSizes),
    ...tableConverters,
  })

// One set of converters per photo width, built once rather than on every render
const converterCache = new Map<string, ReturnType<typeof jsxConverters>>()
const convertersFor = (imageSizes = '') => {
  let converters = converterCache.get(imageSizes)
  if (!converters) {
    converters = jsxConverters(imageSizes || undefined)
    converterCache.set(imageSizes, converters)
  }
  return converters
}

type Props = {
  data: DefaultTypedEditorState
  /**
   * Long-form text (the core asks for it on the privacy policy popup). The `.rich-text` styles in
   * src/styles/components.css are always on, so it changes nothing here
   */
  prose?: boolean
  /** The width photos in the text show at, when narrower than a 48rem column */
  imageSizes?: string
} & React.HTMLAttributes<HTMLDivElement>

export default function RichText(props: Props) {
  const { className, imageSizes, prose: _prose, ...rest } = props
  return (
    <ConvertRichText
      className={cn('payload-richtext rich-text', className)}
      converters={convertersFor(imageSizes)}
      {...rest}
    />
  )
}
