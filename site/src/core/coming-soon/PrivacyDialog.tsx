'use client'

import { X } from 'lucide-react'
import React, { createContext, useCallback, useContext, useEffect, useId, useRef } from 'react'

import { coreUi } from '@/core.ui'
import { site } from '@/site.config'

import { cn } from '../cn'
import { samePath } from '../paths'

const OpenPrivacy = createContext<(() => void) | null>(null)

/** Inside a `PrivacyDialog`: opens the privacy policy popup. Elsewhere `null` (link to the page). */
export const usePrivacyDialog = () => useContext(OpenPrivacy)

type Props = {
  children: React.ReactNode
  /** Open on arrival (a link to the policy while the coming soon page is up) */
  initiallyOpen?: boolean
  /** The policy, rendered on the server from the site's privacy policy page */
  policy: React.ReactNode
  title: string
}

/**
 * The privacy policy as a popup, for the coming soon page, where the policy's own page would show
 * the site's menu. A native modal dialog: Escape, the close button or a click outside closes it.
 * Drawn with the cookie banner's classes (`coreUi.banner`, `coreUi.bannerHeading`).
 */
export function PrivacyDialog({ children, initiallyOpen, policy, title }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()

  const open = useCallback(() => {
    // The page behind stays put while the policy scrolls
    document.documentElement.style.overflow = 'hidden'
    dialog.current?.showModal()
  }, [])

  useEffect(() => {
    if (initiallyOpen) open()
  }, [initiallyOpen, open])

  const onClose = () => {
    document.documentElement.style.overflow = ''
    // Arrived at the policy's address: closing leaves the coming soon page at the home address
    if (samePath(window.location.pathname, site.privacyPolicyPath)) {
      window.history.replaceState(null, '', '/')
    }
  }

  return (
    <OpenPrivacy.Provider value={open}>
      {children}
      <dialog
        aria-labelledby={`${id}-title`}
        className={cn(
          coreUi.banner,
          'm-auto max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-3xl p-0 text-inherit shadow-2xl backdrop:bg-black/75',
        )}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close()
        }}
        onClose={onClose}
        ref={dialog}
      >
        <div className="flex max-h-[calc(100svh-2rem)] flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-current/15 px-6 py-4">
            <h2 className={coreUi.bannerHeading} id={`${id}-title`}>
              {title}
            </h2>
            <button
              aria-label="Close"
              className={cn(coreUi.muted, 'grid size-11 shrink-0 place-items-center rounded-sm')}
              onClick={() => dialog.current?.close()}
              type="button"
            >
              <X aria-hidden="true" className="size-6" />
            </button>
          </div>
          <div className="overflow-y-auto px-6 py-6">{policy}</div>
        </div>
      </dialog>
    </OpenPrivacy.Provider>
  )
}
