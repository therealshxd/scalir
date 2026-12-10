import { slugify } from 'payload/shared'

/**
 * What the Duplicate popup needs to know about a collection: which field is the item's name,
 * whether it has a slug, and what to call one item. Read from the collection's config on the
 * server (the admin bar's edit target) or in the admin (the client config), so it has no other
 * imports: the browser reads it.
 */
export type DuplicateShape = {
  collection: string
  titleField: string
  hasSlug: boolean
  singular: string
}

export type CopyInput = { name: string; slug: string }
export type CopyErrors = { name?: string; slug?: string; form?: string }

type FieldLike = { name?: unknown; type?: unknown; fields?: unknown }

const hasSlugField = (fields: unknown[]): boolean =>
  fields.some((field) => {
    const f = field as FieldLike
    if (f.name === 'slug') return true
    // slugField() puts the slug in a row beside its "generate" switch
    return f.type === 'row' && Array.isArray(f.fields) && hasSlugField(f.fields)
  })

export const duplicateShape = (config: {
  slug: string
  admin?: { useAsTitle?: string }
  fields: unknown[]
  labels?: { singular?: unknown }
}): DuplicateShape => {
  const singular = config.labels?.singular
  return {
    collection: config.slug,
    titleField: config.admin?.useAsTitle ?? 'id',
    hasSlug: hasSlugField(config.fields),
    singular: typeof singular === 'string' ? singular.toLowerCase() : config.slug,
  }
}

/** Payload's own slugify, so the popup shows the slug the server will keep */
export const slugFromName = (name: string): string => slugify(name) ?? ''

export const copyDefaults = (title: string, slug?: string | null): CopyInput => ({
  name: `${title} (copy)`,
  slug: slug ? `${slug}-copy` : '',
})

export const checkCopy = (input: CopyInput, shape: DuplicateShape): CopyErrors | null => {
  if (!input.name.trim()) return { name: 'Give the copy a name.' }
  if (shape.hasSlug && !slugFromName(input.slug)) return { slug: 'Give the copy a slug.' }
  return null
}

/** The body for Payload's `POST /api/<collection>/<id>/duplicate`: what differs from the original */
export const duplicateBody = (
  input: CopyInput,
  shape: DuplicateShape,
): Record<string, unknown> => ({
  [shape.titleField]: input.name.trim(),
  ...(shape.hasSlug ? { slug: slugFromName(input.slug) } : {}),
  _status: 'draft',
})

const UNKNOWN = 'The copy could not be made. Please try again.'

type PayloadError = { message?: string; data?: { errors?: { path?: string; message?: string }[] } }

/** Payload's error reply, as messages under the popup's fields (or above them) */
export const readDuplicateErrors = (json: unknown, shape?: DuplicateShape): CopyErrors => {
  const errors = (json as { errors?: PayloadError[] } | null)?.errors
  if (!Array.isArray(errors) || errors.length === 0) return { form: UNKNOWN }
  const out: CopyErrors = {}
  for (const error of errors) {
    const fieldErrors = error.data?.errors ?? []
    for (const { path, message } of fieldErrors) {
      const taken = message === 'Value must be unique'
      if (path === 'slug') {
        out.slug = taken ? 'That slug is already used. Choose another.' : message
      } else if (shape && path === shape.titleField) {
        out.name = message
      } else if (taken && shape?.hasSlug) {
        // Only the name and slug differ from the original, so any other clash is on something
        // worked out from the slug (a campaign's address: /who-we-help/<audience>/<slug>)
        out.slug = 'That slug is already used. Choose another.'
      } else {
        out.form = message ?? UNKNOWN
      }
    }
    if (fieldErrors.length === 0) out.form = error.message ?? UNKNOWN
  }
  return out
}

/**
 * Duplicate is offered for a saved item to someone who may create more of them, and never in a
 * drawer: the copy opens with a full page load, which would leave the screen underneath
 */
export const canDuplicate = ({
  id,
  permissions,
  collection,
  inDrawer = false,
}: {
  id?: string | number | null
  permissions?: { collections?: Record<string, { create?: boolean } | undefined> } | null
  collection: string
  inDrawer?: boolean
}): boolean =>
  !inDrawer && id != null && id !== '' && Boolean(permissions?.collections?.[collection]?.create)

export const adminEditPath = (
  collection: string,
  id: string | number,
  adminRoute = '/admin',
): string => `${adminRoute}/collections/${collection}/${id}`

/** What the popup holds while someone types: the slug follows the name until it is typed in */
export type CopyState = CopyInput & { slugTouched: boolean }

export const typeName = (state: CopyState, name: string): CopyState => ({
  ...state,
  name,
  slug: state.slugTouched ? state.slug : slugFromName(name),
})

export const typeSlug = (state: CopyState, slug: string): CopyState => ({
  ...state,
  slug,
  slugTouched: true,
})
