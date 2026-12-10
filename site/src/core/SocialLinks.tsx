import React from 'react'

import { cn } from './cn'
import { PlatformIcon } from './PlatformIcon'
import { findPlatform, socialPlatforms } from './platforms'

type Social = {
  id?: string | null
  platform?: string | null
  url?: string | null
  /** Button text: blank shows the icon on its own */
  label?: string | null
}

/** Whether the words name the platform as a word of their own ("Follow us on X" does, "Next gig" doesn't). */
const names = (text: string, platform: string) =>
  new RegExp(
    `(^|[^\\p{L}\\p{N}])${platform.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`,
    'iu',
  ).test(text)

/**
 * Buttons for the socials in Site settings → Company, in the site's design: the icon on its own
 * (`iconOnlyClassName`, named for screen readers), or with the social's button text beside it
 * (`textClassName`), the platform added for screen readers when the text doesn't name it.
 */
export function SocialLinks({
  socials,
  className,
  buttonClassName,
  iconOnlyClassName,
  textClassName,
}: {
  socials: Social[] | null | undefined
  className?: string
  buttonClassName?: string
  iconOnlyClassName?: string
  textClassName?: string
}) {
  if (!socials?.length) return null
  return (
    <ul className={cn('flex flex-wrap items-center gap-3', className)}>
      {socials.map(({ id, label, platform, url }) => {
        const found = findPlatform(socialPlatforms, platform)
        if (!found || !url) return null
        const text = label?.trim()
        return (
          <li key={id ?? platform}>
            <a
              aria-label={text ? undefined : found.label}
              className={cn(
                'inline-flex h-11 items-center justify-center gap-2',
                buttonClassName,
                text ? cn('px-4 text-sm', textClassName) : cn('w-11', iconOnlyClassName),
              )}
              href={url}
              rel="noreferrer"
              target="_blank"
            >
              <PlatformIcon icon={found.icon} />
              {text && (
                <span>
                  {text}
                  {!names(text, found.label) && <span className="sr-only"> on {found.label}</span>}
                </span>
              )}
            </a>
          </li>
        )
      })}
    </ul>
  )
}
