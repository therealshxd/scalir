'use client'

import React, { useEffect, useRef } from 'react'

import { track as coreTrack, type TrackEvent } from '@/core/analytics/track'
import { toolEvents } from '@/apps/events'
import { GOALS } from '@/apps/image-optimiser/start'

// Loads the tool's bundle and mounts it in place of the server-rendered shell. One page loads the
// bundle once, however many App sections it has. Nothing here re-renders the shell's children
// through React: the tool replaces them, so state is kept out of React and the failure message is
// shown by un-hiding an element the shell already holds.

type Options = {
  goal: string | null
  format: string | null
  maxDim: number | null
  maxMB: number | null
  qualityFloor: number | null
  persist: boolean
  showFullApp: boolean
}

type Handle = { destroy(): void }
type Mount = (el: HTMLElement, options: Record<string, unknown>) => Handle

// One import per page
let bundle: Promise<{ mount: Mount }> | null = null
const loadBundle = (src: string) => {
  if (!bundle) {
    bundle = import(/* webpackIgnore: true */ /* turbopackIgnore: true */ src).catch((error) => {
      bundle = null
      throw error
    })
  }
  return bundle
}

// The shells waiting for their tool, in page order: a file dropped elsewhere on the page goes to
// the first
const waiting = new Set<{ take: (files: File[]) => void }>()

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files')

// ---- Analytics ----
// What the tool may send: its own event names, small primitive details, never a name the visitor
// typed (a preset) or a file name. The full app's presets carry the visitor's own names, so
// `preset` only ever passes a goal's fixed label.
const DETAIL_KEYS = new Set(['count', 'images', 'quality', 'outcome', 'goal', 'format', 'value'])
const GOAL_LABELS = new Set(GOALS.map((g) => g.label))
const clickEvents = new Set(['download-zip', 'save-folder', 'preset'])
const isToolEvent = (event: string): event is keyof typeof toolEvents => event in toolEvents

const send = (event: string, data: Record<string, unknown> = {}) => {
  if (!isToolEvent(event)) return
  const details: Record<string, string> = {}
  for (const [key, value] of Object.entries(data)) {
    if (!DETAIL_KEYS.has(key)) continue
    if (typeof value === 'number' && Number.isFinite(value)) details[key] = String(value)
    else if (typeof value === 'string' && value.length <= 24 && /^[\w .-]+$/.test(value)) {
      details[key] = value
    }
  }
  coreTrack(event as TrackEvent, details)
}

/** download-zip, save-folder and preset reach analytics only as `data-track` clicks */
const onTrackedClick = (e: MouseEvent) => {
  const el = (e.target as Element | null)?.closest?.<HTMLElement>('[data-track]')
  const name = el?.dataset.track
  if (!el || !name || !clickEvents.has(name)) return
  const value = el.dataset.trackValue
  if (name === 'preset') send(name, value && GOAL_LABELS.has(value) ? { value } : {})
  else send(name)
}

export const AppMount: React.FC<{
  anchor: string
  embed: string
  fullAppUrl: string
  options: Options
  children: React.ReactNode
}> = ({ anchor, embed, fullAppUrl, options, children }) => {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = host.current
    if (!el) return
    let handle: Handle | null = null
    let started = false
    let destroyed = false
    let replay: string | null = null
    const pending: File[] = []

    const fail = () => {
      // The shell already holds the message (hidden); this only shows it
      el.setAttribute('data-failed', '')
    }

    const start = () => {
      if (started || destroyed) return
      started = true
      loadBundle(embed).then(
        ({ mount }) => {
          if (destroyed) return
          stopWaiting()
          const { goal, format, maxDim, maxMB, qualityFloor, persist, showFullApp } = options
          handle = mount(el, {
            goal,
            format,
            // Page presets beyond goal and format (Task 6); null is absent
            settings: { maxDim, maxMB, qualityFloor },
            persist,
            showFullApp,
            anchor,
            initialFiles: pending.splice(0),
            track: send,
            // From the server (FULL_APP_URL): staging opens its own copy of the app
            fullAppUrl,
          })
          el.addEventListener('click', onTrackedClick, true)
          if (replay) clickInTool(replay)
        },
        () => {
          started = false
          fail()
        },
      )
    }

    // A click on a stand-in control loads the tool and then presses the same control in it
    const clickInTool = (text: string) => {
      requestAnimationFrame(() => {
        const found = Array.from(
          el.querySelectorAll<HTMLElement>('.scalir-tool button, .scalir-tool a'),
        ).find((b) => b.textContent?.trim() === text)
        found?.click()
      })
    }

    const take = (files: File[]) => {
      if (!files.length) return
      pending.push(...files)
      start()
    }

    const onClick = (e: MouseEvent) => {
      const control = (e.target as Element | null)?.closest<HTMLElement>('[data-shell-action]')
      if (!control || handle) return
      replay = control.textContent?.trim() || null
      start()
    }
    const onChange = (e: Event) => {
      const input = e.target as HTMLInputElement
      if (!input.matches?.('[data-shell-input]') || handle) return
      take(Array.from(input.files ?? []))
      input.value = ''
    }
    // Files dragged over the page before the tool is there: start loading, and keep what is dropped
    const onDragEnter = (e: DragEvent) => {
      if (hasFiles(e)) start()
    }
    const onDragOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault()
    }
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      // Every waiting shell hears the drop, only the first takes it
      if (waiting.values().next().value?.take === take) take(Array.from(e.dataTransfer?.files ?? []))
    }

    const me = { take }
    waiting.add(me)
    const stopWaiting = () => {
      waiting.delete(me)
      el.removeEventListener('click', onClick)
      el.removeEventListener('change', onChange)
      document.removeEventListener('dragenter', onDragEnter)
      document.removeEventListener('dragover', onDragOver)
      document.removeEventListener('drop', onDrop)
    }
    el.addEventListener('click', onClick)
    el.addEventListener('change', onChange)
    document.addEventListener('dragenter', onDragEnter)
    document.addEventListener('dragover', onDragOver)
    document.addEventListener('drop', onDrop)

    // Near the viewport is soon enough: the bundle is a few hundred kB before any codec
    let observer: IntersectionObserver | null = null
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer?.disconnect()
            start()
          }
        },
        { rootMargin: '600px 0px' },
      )
      observer.observe(el)
    } else {
      start()
    }

    return () => {
      destroyed = true
      observer?.disconnect()
      stopWaiting()
      el.removeEventListener('click', onTrackedClick, true)
      handle?.destroy()
    }
  }, [anchor, embed, fullAppUrl, options])

  return (
    <div className="app-mount" data-app-mount ref={host}>
      {children}
    </div>
  )
}
