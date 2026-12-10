'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import React from 'react'

import { coreUi } from '@/core.ui'

import { cn } from '../cn'

export type BrowserItem = { id: number; year: string; categories: string[]; card: React.ReactNode }

type Props = {
  items: BrowserItem[]
  categories: { slug: string; title: string }[]
  years: string[]
  wording: { all: string; allYears: string; empty: string }
}

/** One row of filter buttons (`coreUi.filter`, `filterActive`). */
function Filters({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: string | null; label: string }[]
  value: string | null
  onChange: (value: string | null) => void
}) {
  return (
    <div aria-label={label} className="flex flex-wrap gap-2" role="group">
      {options.map((option) => (
        <button
          aria-pressed={value === option.value}
          className={cn(
            'min-h-12 px-5 transition-colors',
            value === option.value ? coreUi.filterActive : coreUi.filter,
          )}
          key={option.value ?? 'all'}
          onClick={() => onChange(option.value)}
          type="button"
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/**
 * The Gallery index: every listed gallery as a card, filtered by category and year. The filters
 * live in the address (?category=…&year=…) so a filtered view can be shared or bookmarked.
 */
export function GalleryBrowser({ items, categories, years, wording }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const category = categories.some((c) => c.slug === params.get('category'))
    ? params.get('category')
    : null
  const year = years.includes(params.get('year') ?? '') ? params.get('year') : null

  const set = (key: 'category' | 'year', value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    const query = next.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  const shown = items.filter(
    (item) => (!category || item.categories.includes(category)) && (!year || item.year === year),
  )

  return (
    <>
      {(categories.length > 0 || years.length > 1) && (
        <div className="mb-10 flex flex-col gap-3">
          {categories.length > 0 && (
            <Filters
              label="Filter by category"
              onChange={(value) => set('category', value)}
              options={[
                { value: null, label: wording.all },
                ...categories.map((c) => ({ value: c.slug, label: c.title })),
              ]}
              value={category}
            />
          )}
          {years.length > 1 && (
            <Filters
              label="Filter by year"
              onChange={(value) => set('year', value)}
              options={[
                { value: null, label: wording.allYears },
                ...years.map((y) => ({ value: y, label: y })),
              ]}
              value={year}
            />
          )}
        </div>
      )}
      {shown.length ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((item) => (
            <React.Fragment key={item.id}>{item.card}</React.Fragment>
          ))}
        </div>
      ) : (
        <p className={cn('text-lg', coreUi.muted)}>{wording.empty}</p>
      )}
    </>
  )
}
