'use client'

import { ArrowRight, Menu, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useState } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/utilities/ui'

export type NavItem = { label: string; href: string; newTab?: boolean | null }

const isActive = (pathname: string, href: string) => {
  if (href.includes('#') || /^[a-z]+:/i.test(href)) return false
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

// Ported from the Lovable design's SiteHeader (components/site-shell.tsx)
export const HeaderClient: React.FC<{
  items: NavItem[]
  cta: { href: string; label: string } | null
  logo: React.ReactNode
  homeLabel: string
}> = ({ items, cta, logo, homeLabel }) => {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  const linkClass = (href: string) => cn('nav-link', isActive(pathname, href) && 'active')

  return (
    <>
      <header className="site-header">
        <div className="site-container flex h-full items-center justify-between gap-5">
          <Link aria-label={homeLabel} href="/">
            {logo}
          </Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-9 md:flex">
            {items.map((item, i) => (
              <Link
                aria-current={isActive(pathname, item.href) ? 'page' : undefined}
                className={linkClass(item.href)}
                href={item.href}
                key={i}
                {...(item.newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            {cta && (
              <Button asChild className="hidden sm:inline-flex" variant="brand">
                <Link href={cta.href}>
                  {cta.label} <ArrowRight />
                </Link>
              </Button>
            )}
            <Button
              aria-controls="mobile-navigation"
              aria-expanded={open}
              aria-label={open ? 'Close menu' : 'Open menu'}
              className="md:hidden"
              onClick={() => setOpen(!open)}
              size="icon"
              variant="ghost"
            >
              {open ? <X /> : <Menu />}
            </Button>
          </div>
        </div>
      </header>
      {open && (
        <nav aria-label="Mobile navigation" className="mobile-nav flex-wrap" id="mobile-navigation">
          {items.map((item, i) => (
            <Link className={linkClass(item.href)} href={item.href} key={i} onClick={close}>
              {item.label}
            </Link>
          ))}
          {cta && (
            <Link className="nav-link sm:hidden" href={cta.href} onClick={close}>
              {cta.label}
            </Link>
          )}
        </nav>
      )}
    </>
  )
}
