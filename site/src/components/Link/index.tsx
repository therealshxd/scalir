import { ArrowRight, PhoneCall } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Button, type ButtonProps } from '@/components/ui/button'
import type { Page } from '@/payload-types'
import { pagePath } from '@/utilities/pagePath'
import { cn } from '@/utilities/ui'

type Linked = Page | { slug?: string | null; _status?: string | null }

type Reference = {
  relationTo: 'pages'
  value: Linked | string | number
}

export type CMSLinkType = {
  appearance?: 'inline' | ButtonProps['variant'] | null
  arrow?: boolean | null
  children?: React.ReactNode
  className?: string
  label?: string | null
  newTab?: boolean | null
  reference?: Reference | null
  size?: ButtonProps['size'] | null
  type?: 'custom' | 'reference' | 'phone' | null
  url?: string | null
  /** Added on read for "Phone number" links (src/fields/link.ts) */
  phoneHref?: string | null
  phoneNumber?: string | null
  /** Added on read when the link points into a module that's switched off (src/core/links.ts) */
  moduleOff?: boolean | null
  onClick?: () => void
}

/** Public URL of a linked document; null (so the link isn't shown) while it's unpublished. */
export const hrefFor = (reference?: Reference | null): string | null => {
  if (!reference || typeof reference.value !== 'object' || !reference.value.slug) return null
  if ('_status' in reference.value && reference.value._status === 'draft') return null
  const { value } = reference
  return ('path' in value && value.path) || pagePath(value)
}

export const linkHref = ({
  type,
  reference,
  url,
  phoneHref,
  moduleOff,
}: Pick<CMSLinkType, 'type' | 'reference' | 'url' | 'phoneHref' | 'moduleOff'>) =>
  moduleOff
    ? null
    : (type === 'reference' ? hrefFor(reference) : type === 'phone' ? phoneHref : url) || null

/** The label, with {number} replaced for "Phone number" links. */
export const linkLabel = ({ label, phoneNumber }: Pick<CMSLinkType, 'label' | 'phoneNumber'>) =>
  label?.replaceAll('{number}', phoneNumber ?? '') ?? null

export const CMSLink: React.FC<CMSLinkType> = (props) => {
  const { appearance = 'inline', arrow = true, children, className, newTab, size, onClick } = props

  const href = linkHref(props)
  const label = linkLabel(props)
  if (!href) return null

  const isPhone = href.startsWith('tel:')
  const newTabProps = newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {}
  const content = (
    <>
      {isPhone && appearance !== 'inline' && <PhoneCall />}
      {label}
      {children}
      {!isPhone && arrow && appearance !== 'inline' && <ArrowRight />}
    </>
  )

  if (appearance === 'inline') {
    return (
      <Link className={cn(className)} href={href} onClick={onClick} {...newTabProps}>
        {content}
      </Link>
    )
  }

  return (
    <Button
      asChild
      className={cn(appearance === 'link' && 'px-0', className)}
      size={size ?? (appearance === 'link' ? 'default' : 'lg')}
      variant={appearance}
    >
      <Link href={href} onClick={onClick} {...newTabProps}>
        {content}
      </Link>
    </Button>
  )
}
