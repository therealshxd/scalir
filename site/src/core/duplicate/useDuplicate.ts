'use client'

import { useCallback, useState } from 'react'

import {
  adminEditPath,
  checkCopy,
  copyDefaults,
  duplicateBody,
  readDuplicateErrors,
  typeName,
  typeSlug,
  type CopyErrors,
  type CopyState,
  type DuplicateShape,
} from './shape'

/** One item to copy; `note` is an extra line in the popup (the edit screen's unsaved changes) */
export type DuplicateRequest = { shape: DuplicateShape; id: string | number; note?: string }

export type DuplicatePhase = 'loading' | 'ready' | 'saving'

const EMPTY: CopyState = { name: '', slug: '', slugTouched: false }

/**
 * The popup's work: read the original (its latest draft) to fill in the copy, then send Payload's
 * own duplicate request with the new name and slug. On success the copy opens in the admin; on
 * an error the popup stays open with the message under its field.
 */
export const useDuplicate = (
  request: DuplicateRequest | null,
  { apiRoute = '/api', adminRoute = '/admin' }: { apiRoute?: string; adminRoute?: string } = {},
) => {
  const [phase, setPhase] = useState<DuplicatePhase>('loading')
  const [copy, setCopy] = useState<CopyState>(EMPTY)
  const [errors, setErrors] = useState<CopyErrors>({})

  const load = useCallback(async () => {
    if (!request) return
    const { shape, id } = request
    setPhase('loading')
    setErrors({})
    setCopy(EMPTY)
    try {
      const res = await fetch(`${apiRoute}/${shape.collection}/${id}?depth=0&draft=true`, {
        credentials: 'include',
      })
      if (!res.ok) throw new Error(String(res.status))
      const doc = (await res.json()) as Record<string, unknown>
      const title = doc[shape.titleField]
      const slug = doc.slug
      setCopy({
        ...copyDefaults(
          typeof title === 'string' ? title : '',
          typeof slug === 'string' ? slug : null,
        ),
        slugTouched: false,
      })
    } catch {
      setErrors({ form: 'The original could not be read. Please close this and try again.' })
    }
    setPhase('ready')
  }, [apiRoute, request])

  const submit = useCallback(async () => {
    if (!request || phase !== 'ready') return
    const { shape, id } = request
    const problems = checkCopy(copy, shape)
    if (problems) {
      setErrors(problems)
      return
    }
    setPhase('saving')
    setErrors({})
    try {
      const res = await fetch(`${apiRoute}/${shape.collection}/${id}/duplicate?draft=true`, {
        body: JSON.stringify(duplicateBody(copy, shape)),
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      })
      const json = (await res.json().catch(() => null)) as { doc?: { id?: string | number } } | null
      const newId = json?.doc?.id
      if (res.ok && newId != null) {
        window.location.assign(adminEditPath(shape.collection, newId, adminRoute))
        return
      }
      setErrors(readDuplicateErrors(json, shape))
    } catch {
      setErrors(readDuplicateErrors(null))
    }
    setPhase('ready')
  }, [adminRoute, apiRoute, copy, phase, request])

  return {
    copy,
    errors,
    load,
    phase,
    setName: (name: string) => setCopy((state) => typeName(state, name)),
    setSlug: (slug: string) => setCopy((state) => typeSlug(state, slug)),
    submit,
  }
}
