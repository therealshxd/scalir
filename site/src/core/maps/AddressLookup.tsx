'use client'

import React, { useEffect, useId, useRef, useState } from 'react'

import { coreUi } from '@/core.ui'

import {
  isAddressLine2Field,
  isAddressLineField,
  isCountryField,
  isPostcodeField,
  isTownField,
} from '../addresses/rules'
import { cn } from '../cn'
import type { AddressSuggestion, FoundAddress } from './places'

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'role'> & {
  /** The country being looked up in, read when a lookup starts (it can change in the form) */
  country: () => string
  /**
   * The address picked: fill in the fields (the first address line is this input). A postcode
   * picked on its own has no first line: it empties, for the house and street, keeping the focus.
   * Defaults to `fillAddressFields`
   */
  onPick?: (address: FoundAddress, input: HTMLInputElement) => void
}

const newSession = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`.padEnd(16, '0')

/**
 * An address's first line with Google's address suggestions as you type (/next/address, the maps
 * module). A combobox: arrow keys move through the list, Enter picks, Escape closes; typing the
 * whole address by hand works as before. Each address looked up is one session, as Google bills
 * it, ended by the pick.
 */
export function AddressLookup({
  className,
  country,
  onPick = fillAddressFields,
  onChange,
  ...input
}: Props) {
  const id = useId()
  const listId = `${id}-list`
  const ref = useRef<HTMLInputElement>(null)
  const session = useRef<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const [items, setItems] = useState<AddressSuggestion[]>([])
  const [active, setActive] = useState(-1)
  const open = items.length > 0

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const close = () => {
    setItems([])
    setActive(-1)
  }

  const lookUp = (text: string) => {
    window.clearTimeout(timer.current)
    if (text.trim().length < 3) return close()
    timer.current = window.setTimeout(async () => {
      session.current ??= newSession()
      const res = await fetch('/next/address/suggest', {
        body: JSON.stringify({ country: country(), input: text, session: session.current }),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      }).catch(() => null)
      const data = res?.ok ? ((await res.json()) as { suggestions: AddressSuggestion[] }) : null
      // Only if it's still what's typed, and they haven't moved on to another field
      if (ref.current?.value !== text || document.activeElement !== ref.current) return
      setItems(data?.suggestions ?? [])
      setActive(-1)
    }, 300)
  }

  const pick = async (item: AddressSuggestion) => {
    close()
    const res = await fetch('/next/address/place', {
      body: JSON.stringify({ id: item.id, session: session.current }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    }).catch(() => null)
    session.current = null
    const data = res?.ok ? ((await res.json()) as { address: FoundAddress }) : null
    if (data?.address && ref.current) {
      onPick(data.address, ref.current)
      if (!data.address.line1) ref.current.focus()
    }
  }

  return (
    <div className="relative">
      <input
        {...input}
        aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={open}
        className={className}
        onBlur={() => {
          window.clearTimeout(timer.current)
          window.setTimeout(close, 150)
        }}
        onChange={(e) => {
          onChange?.(e)
          lookUp(e.target.value)
        }}
        onKeyDown={(e) => {
          if (!open) return
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            const step = e.key === 'ArrowDown' ? 1 : -1
            setActive((i) => (i + step + items.length) % items.length)
          } else if (e.key === 'Enter' && active >= 0) {
            e.preventDefault()
            void pick(items[active])
          } else if (e.key === 'Escape') {
            close()
          }
        }}
        ref={ref}
        role="combobox"
      />
      <div
        className={cn(
          'absolute inset-x-0 top-full z-20 mt-1 overflow-hidden',
          coreUi.suggestions,
          !open && 'hidden',
        )}
      >
        <ul id={listId} role="listbox">
          {items.map((item, i) => (
            <li
              aria-selected={i === active}
              className={cn('cursor-pointer px-4 py-3', i === active && coreUi.suggestionActive)}
              id={`${id}-${i}`}
              key={item.id}
              // Before the input's blur, so the pick isn't lost
              onMouseDown={(e) => {
                e.preventDefault()
                void pick(item)
              }}
              role="option"
            >
              <span className="block">{item.main}</span>
              {item.secondary && (
                <span className={cn('block text-sm', coreUi.muted)}>{item.secondary}</span>
              )}
            </li>
          ))}
        </ul>
        {/* Google requires this attribution, unchanged, wherever its suggestions show */}
        <p
          className="border-t px-4 py-2 text-right text-xs"
          style={{
            borderColor: 'color-mix(in srgb, currentcolor 20%, transparent)',
            fontFamily: 'Roboto, Arial, sans-serif',
          }}
          translate="no"
        >
          Google Maps
        </p>
      </div>
    </div>
  )
}

/**
 * Fills a form's address fields from the picked address, finding them by name (line1 or address,
 * line2, town or city, postcode or zip, country: ../addresses/rules.ts). A postcode picked on its
 * own empties the first line (what was typed was the postcode) and leaves the second; the rest
 * keep what's there when Google has nothing, and the country only changes to one the list has.
 */
export function fillAddressFields(address: FoundAddress, input: HTMLInputElement) {
  const form = input.form
  if (!form) return
  input.value = address.line1
  // What each field becomes; null leaves it as it is
  const valueFor = (name: string) => {
    if (isAddressLine2Field(name)) return address.line1 ? address.line2 : null
    if (isTownField(name)) return address.town || null
    if (isPostcodeField(name)) return address.postcode || null
    if (isCountryField(name)) return address.country || null
    return null
  }
  for (const field of Array.from(form.elements)) {
    if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement)) continue
    if (field === input || !field.name || isAddressLineField(field.name)) continue
    const value = valueFor(field.name)
    if (value === null) continue
    if (field instanceof HTMLSelectElement) {
      if (Array.from(field.options).some((o) => o.value === value)) field.value = value
    } else {
      field.value = value
    }
  }
}
