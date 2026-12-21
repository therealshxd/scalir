import { PreviewSearchParams } from '@/app/(frontend)/next/preview/route'
import { PayloadRequest } from 'payload'

type Props = {
  collection: 'pages'
  /** The page's address, from `pagePath` (src/utilities/pagePath.ts) */
  path: string | null
  req: PayloadRequest
}

export const generatePreviewPath = ({ path }: Props) => {
  if (!path) return null

  const encodedParams = new URLSearchParams({
    path,
    previewSecret: process.env.PREVIEW_SECRET || '',
  } satisfies PreviewSearchParams)

  return `/next/preview?${encodedParams.toString()}`
}
