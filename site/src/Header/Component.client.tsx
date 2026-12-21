'use client'

import { ExternalLink, Menu, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import { cn } from '@/utilities/ui'

export type NavItem = {
  label: string
  href: string
  badge?: string | null
  newTab?: boolean | null
}

const isActive = (pathname: string, href: string) => {
  if (href.includes('#') || /^[a-z]+:/i.test(href)) return false
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

/**
 * The sticky site header: brand, main navigation with a 2 px bar under the current page, the
 * "Open full app" button and, under 1024 px, a menu button. A rule appears under it once the page
 * scrolls (design/comps/site-*.html).
 */
export const HeaderClient: React.FC<{
  items: NavItem[]
  cta: { href: string; label: string } | null
}> = ({ items, cta }) => {
  const pathname = usePathname()
  // The menu is open for the page it was opened on, so going to another page closes it
  const [openAt, setOpenAt] = useState<string | null>(null)
  const open = openAt === pathname
  const setOpen = (value: boolean) => setOpenAt(value ? pathname : null)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 0)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Escape closes the menu
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenAt(null)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const renderItem = (item: NavItem, i: number) => {
    const current = isActive(pathname, item.href)
    return (
      <Link
        aria-current={current ? 'page' : undefined}
        href={item.href}
        key={i}
        {...(item.newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
      >
        {item.label}
        {item.badge && <span className="st-badge st-badge--soon">{item.badge}</span>}
      </Link>
    )
  }

  return (
    <header className={cn('st-header', scrolled && 'is-scrolled')}>
      <div className="st-wrap st-header-row">
        <Link className="st-brand" href="/">
          {/* eslint-disable-next-line @next/next/no-img-element -- a 28 px mark, nothing to optimise */}
          <img alt="" height={28} src="/brand/scalir-mark.png" width={28} />
          Scalir
        </Link>
        <nav aria-label="Main" className="st-nav">
          {items.map(renderItem)}
        </nav>
        <div className="st-header-actions">
          {cta && (
            // A plain <a>, not next/link: the full app is a separate application on app.scalir.org
            <a className="st-btn st-btn--secondary" href={cta.href}>
              {cta.label}
              <ExternalLink aria-hidden="true" className="st-icon" />
            </a>
          )}
          <button
            aria-controls="mobile-navigation"
            aria-expanded={open}
            aria-label={open ? 'Close menu' : 'Menu'}
            className="st-btn st-btn--secondary st-btn--icon st-menu-btn"
            onClick={() => setOpen(!open)}
            type="button"
          >
            {open ? <X aria-hidden="true" className="st-icon" /> : <Menu aria-hidden="true" className="st-icon" />}
          </button>
        </div>
      </div>
      {open && (
        <nav aria-label="Main menu" className="st-mobile-nav" id="mobile-navigation">
          <div className="st-wrap">{items.map(renderItem)}</div>
        </nav>
      )}
    </header>
  )
}
