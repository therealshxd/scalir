'use client'

import { Check, ChevronDown } from 'lucide-react'
import React, { useCallback, useRef, useState, useSyncExternalStore } from 'react'

import { cn } from '../cn'

type Option = { label: string; value: string }

type Props = {
  /**
   * The design's class for a drop-down (`coreUi.select`). Its parts are `<base>__button`,
   * `__value`, `__list`, `__option`, `__chevron` and `__tick`; `<base>--multi` when several can be
   * chosen; and the states `is-enhanced` (our own list is in use), `is-open`, `is-empty`, and
   * `is-active` on the option under the pointer or the arrow keys.
   */
  base: string
  /** More classes for the wrapper (`coreUi.control`) */
  className?: string
  /** The plain select's class (`coreUi.input`) */
  inputClassName: string
  /** A chosen answer in the field, when several can be chosen (`coreUi.selectTag`) */
  tagClassName?: string
  id: string
  name: string
  /** The id of the field's label */
  labelId: string
  options: Option[]
  multiple?: boolean
  required?: boolean
  /** The empty field's wording */
  placeholder: string
  defaultValue?: string[]
  invalid?: boolean
  describedBy?: string
}

/**
 * Whether to draw our own list. One choice: wherever there is a mouse; on a phone or tablet the
 * system's own picker is the right tool. Several choices: everywhere but phone and tablet systems,
 * which show the system's control as one line with their own picker (every other browser draws it
 * as a cropped list box). A site keeps the system's control everywhere with
 * `<html data-selects="native">`.
 */
function ownList(multiple: boolean) {
  if (document.documentElement.dataset.selects === 'native') return false
  if (!multiple) return window.matchMedia('(hover: hover) and (pointer: fine)').matches
  const agent = navigator.userAgent
  // An iPad calls itself a Mac
  const mobileSystem =
    /Android|iPhone|iPad|iPod/.test(agent) ||
    (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)
  return !mobileSystem
}
const never = () => () => {}

/** Between the chosen values in one string, so the store's snapshot compares by value. */
const BETWEEN = '\n'
const chosenIn = (select: HTMLSelectElement) =>
  Array.from(select.selectedOptions, (option) => option.value)
    .filter(Boolean)
    .join(BETWEEN)

/**
 * A form's drop-down in the site's design. The plain <select> is always in the page and holds the
 * value, so the form sends the same either way and works before (or without) the script: this
 * component only reads what it holds, so a choice made before the script loaded is kept. With a
 * mouse it is covered by our own box and list: up and down move, Enter or Space chooses, Escape
 * closes, typing jumps to a match. Where several can be chosen the list stays open while they are
 * ticked, and the choices show in the field as tags.
 */
export function Select({
  base,
  className,
  inputClassName,
  tagClassName,
  id,
  name,
  labelId,
  options,
  multiple = false,
  required = false,
  placeholder,
  defaultValue = [],
  invalid = false,
  describedBy,
}: Props) {
  const own = useSyncExternalStore(
    never,
    () => ownList(multiple),
    () => false,
  )
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const wrap = useRef<HTMLSpanElement>(null)
  const select = useRef<HTMLSelectElement>(null)
  const button = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  // What is chosen is whatever the select holds: read from it, and again whenever it changes
  const initial = defaultValue.join(BETWEEN)
  const watch = useCallback((changed: () => void) => {
    const el = select.current
    el?.addEventListener('change', changed)
    return () => el?.removeEventListener('change', changed)
  }, [])
  const held = useSyncExternalStore(
    watch,
    () => (select.current ? chosenIn(select.current) : initial),
    () => initial,
  )
  const values = held ? held.split(BETWEEN) : []
  const typed = useRef({ text: '', timer: 0 })

  // "Select" is the empty state, not a choice, unless an answer is optional and can be taken back
  const choices: Option[] =
    multiple || required ? options : [{ label: placeholder, value: '' }, ...options]
  const isChosen = (option: Option) =>
    option.value === '' ? !values.length : values.includes(option.value)
  const picked = options.filter((option) => values.includes(option.value))

  const moveTo = (index: number) => {
    const at = Math.min(Math.max(index, 0), choices.length - 1)
    setActive(at)
    // Kept in view inside the list, without moving the page
    const box = list.current
    const item = box?.children[at] as HTMLElement | undefined
    if (!box || !item) return
    if (item.offsetTop < box.scrollTop) box.scrollTop = item.offsetTop
    else if (item.offsetTop + item.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = item.offsetTop + item.offsetHeight - box.clientHeight
    }
  }

  const toggle = (next: boolean) => {
    if (next === open) return
    setOpen(next)
    if (!next) return setActive(-1)
    // If the list would run off the foot of the screen, the page moves up just enough to show it
    const box = list.current
    const edge = wrap.current?.getBoundingClientRect().bottom
    if (box && edge !== undefined) {
      const short = edge + box.offsetHeight + 24 - window.innerHeight
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (short > 0) window.scrollBy({ behavior: still ? 'auto' : 'smooth', top: short })
    }
    moveTo(Math.max(choices.findIndex(isChosen), 0))
  }

  const choose = (index: number) => {
    const option = choices[index]
    const el = select.current
    if (!option || !el) return
    if (multiple) {
      const ticked = Array.from(el.options).find((o) => o.value === option.value)
      if (ticked) ticked.selected = !ticked.selected
    } else {
      el.value = option.value
    }
    // The select tells this component, and anything else listening to the form
    el.dispatchEvent(new Event('change', { bubbles: true }))
    if (!multiple) toggle(false)
  }

  const jumpTo = (key: string) => {
    window.clearTimeout(typed.current.timer)
    typed.current.text += key.toLowerCase()
    typed.current.timer = window.setTimeout(() => (typed.current.text = ''), 600)
    // "1" finds "£1,000 to £2,500": signs in front of the words are skipped
    const match = choices.findIndex((option) =>
      option.label
        .toLowerCase()
        .replace(/^[^a-z0-9]+/, '')
        .startsWith(typed.current.text),
    )
    if (match < 0) return
    toggle(true)
    moveTo(match)
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    const { key } = event
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault()
      if (!open) toggle(true)
      else moveTo(active + (key === 'ArrowDown' ? 1 : -1))
    } else if (key === 'Home' || key === 'End') {
      if (!open) return
      event.preventDefault()
      moveTo(key === 'Home' ? 0 : choices.length - 1)
    } else if (key === ' ' && typed.current.text) {
      // Part of what is being typed ("web d…"), not a choice
      event.preventDefault()
      jumpTo(key)
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault()
      if (open) choose(active)
      else toggle(true)
    } else if (key === 'Escape') {
      if (!open) return
      event.preventDefault()
      toggle(false)
    } else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      jumpTo(key)
    }
  }

  return (
    <span
      className={cn(
        base,
        multiple && `${base}--multi`,
        className,
        own && 'is-enhanced',
        open && 'is-open',
        !values.length && 'is-empty',
      )}
      ref={wrap}
    >
      {own && (
        <div
          aria-activedescendant={open && active >= 0 ? `${id}-option-${active}` : undefined}
          aria-controls={`${id}-list`}
          aria-describedby={describedBy}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-invalid={invalid || undefined}
          aria-labelledby={labelId}
          aria-required={required || undefined}
          className={`${base}__button`}
          onBlur={() => toggle(false)}
          onClick={() => toggle(!open)}
          onKeyDown={onKeyDown}
          ref={button}
          role="combobox"
          tabIndex={0}
        >
          <span className={`${base}__value`}>
            {multiple && picked.length
              ? picked.map((option, i) => (
                  // Keyed, so only a tag just added plays the design's entrance
                  <span className={cn(tagClassName, 'is-new')} key={option.value}>
                    {option.label}
                    {/* Read out as a list, not as one run of words */}
                    {i < picked.length - 1 && <span className="sr-only">, </span>}
                  </span>
                ))
              : (picked[0]?.label ?? placeholder)}
          </span>
        </div>
      )}
      <select
        aria-describedby={own ? undefined : describedBy}
        aria-hidden={own || undefined}
        aria-invalid={own ? undefined : invalid}
        className={inputClassName}
        defaultValue={multiple ? defaultValue : (defaultValue[0] ?? '')}
        id={id}
        multiple={multiple}
        name={name}
        // The label still points at the select: pass its focus on
        onFocus={own ? () => button.current?.focus() : undefined}
        ref={select}
        tabIndex={own ? -1 : undefined}
      >
        {!multiple && (
          <option disabled={required} value="">
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {(own || !multiple) && (
        <ChevronDown aria-hidden="true" className={`${base}__chevron`} size={20} />
      )}
      {own && (
        // The pointer never takes the focus off the box, so the list stays open while it is used
        <div
          aria-labelledby={labelId}
          aria-multiselectable={multiple || undefined}
          className={`${base}__list`}
          id={`${id}-list`}
          onMouseDown={(event) => event.preventDefault()}
          ref={list}
          role="listbox"
        >
          {choices.map((option, i) => (
            <div
              aria-selected={isChosen(option)}
              className={cn(`${base}__option`, i === active && 'is-active')}
              id={`${id}-option-${i}`}
              key={option.value}
              onClick={() => choose(i)}
              onPointerMove={() => i !== active && setActive(i)}
              role="option"
              style={{ '--i': i } as React.CSSProperties}
            >
              <span>{option.label}</span>
              <Check aria-hidden="true" className={`${base}__tick`} size={16} />
            </div>
          ))}
        </div>
      )}
    </span>
  )
}
