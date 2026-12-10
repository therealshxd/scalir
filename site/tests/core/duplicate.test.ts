// @vitest-environment node
import fs from 'node:fs'
import path from 'node:path'

import type { Config } from 'payload'
import { describe, expect, it } from 'vitest'

import { duplicatePlugin } from '@/core/duplicate/plugin'

import {
  adminEditPath,
  canDuplicate,
  checkCopy,
  copyDefaults,
  duplicateBody,
  duplicateShape,
  readDuplicateErrors,
  slugFromName,
  typeName,
  typeSlug,
  type DuplicateShape,
} from '@/core/duplicate/shape'

const pages: DuplicateShape = {
  collection: 'pages',
  titleField: 'title',
  hasSlug: true,
  singular: 'page',
}
const testimonials: DuplicateShape = {
  collection: 'testimonials',
  titleField: 'name',
  hasSlug: false,
  singular: 'testimonial',
}

describe('duplicate: the popup', () => {
  it('fills in the copy', () => {
    expect(copyDefaults('Web design in Guildford', 'web-design-guildford')).toEqual({
      name: 'Web design in Guildford (copy)',
      slug: 'web-design-guildford-copy',
    })
    expect(copyDefaults('Ana', null)).toEqual({ name: 'Ana (copy)', slug: '' })
  })

  it('makes a slug from a name the way Payload does', () => {
    expect(slugFromName('Web design in Woking')).toBe('web-design-in-woking')
    expect(slugFromName('  !!  ')).toBe('')
  })

  it('refuses an empty name or slug', () => {
    expect(checkCopy({ name: ' ', slug: 'x' }, pages)).toEqual({ name: 'Give the copy a name.' })
    expect(checkCopy({ name: '!!', slug: '' }, pages)).toEqual({ slug: 'Give the copy a slug.' })
    expect(checkCopy({ name: 'A', slug: 'a' }, pages)).toBeNull()
    expect(checkCopy({ name: 'Ana', slug: '' }, testimonials)).toBeNull()
  })

  it('sends the name, the slug and draft', () => {
    expect(duplicateBody({ name: 'A', slug: 'a' }, pages)).toEqual({
      title: 'A',
      slug: 'a',
      _status: 'draft',
    })
    expect(duplicateBody({ name: 'Ana', slug: '' }, testimonials)).toEqual({
      name: 'Ana',
      _status: 'draft',
    })
  })

  it("reads Payload's errors", () => {
    const taken = {
      errors: [
        {
          message: 'The following field is invalid: slug',
          data: { errors: [{ path: 'slug', message: 'Value must be unique' }] },
        },
      ],
    }
    expect(readDuplicateErrors(taken)).toEqual({
      slug: 'That slug is already used. Choose another.',
    })
    expect(
      readDuplicateErrors({ errors: [{ message: 'You are not allowed to perform this action.' }] }),
    ).toEqual({ form: 'You are not allowed to perform this action.' })
    const other = {
      errors: [{ message: 'x', data: { errors: [{ path: 'title', message: 'Too long' }] } }],
    }
    expect(readDuplicateErrors(other, pages)).toEqual({ name: 'Too long' })
    expect(readDuplicateErrors(null)).toEqual({
      form: 'The copy could not be made. Please try again.',
    })
  })
})

describe('duplicate: an address already in use', () => {
  it('puts a clash on an address worked out from the slug under Slug', () => {
    // A campaign's slug is not unique; its address (/who-we-help/<audience>/<slug>) is
    const json = {
      errors: [
        {
          message: 'The following field is invalid: path',
          data: { errors: [{ path: 'path', message: 'Value must be unique' }] },
        },
      ],
    }
    expect(readDuplicateErrors(json, pages)).toEqual({
      slug: 'That slug is already used. Choose another.',
    })
  })
})

describe('duplicate: collections and access', () => {
  it('reads the shape of a collection', () => {
    expect(
      duplicateShape({
        slug: 'pages',
        admin: { useAsTitle: 'title' },
        fields: [
          { name: 'title' },
          { type: 'row', fields: [{ name: 'generateSlug' }, { name: 'slug' }] },
        ],
        labels: { singular: 'Page' },
      }),
    ).toEqual(pages)
    expect(
      duplicateShape({
        slug: 'testimonials',
        admin: { useAsTitle: 'name' },
        fields: [{ name: 'name' }],
        labels: { singular: 'Testimonial' },
      }),
    ).toEqual(testimonials)
    // A label Payload translates (an object) falls back to the slug
    expect(
      duplicateShape({ slug: 'posts', fields: [], labels: { singular: { en: 'Post' } } }).singular,
    ).toBe('posts')
  })

  it('offers Duplicate only for a saved item to someone who may create', () => {
    const permissions = { collections: { pages: { create: true } } }
    expect(canDuplicate({ id: 4, permissions, collection: 'pages' })).toBe(true)
    expect(canDuplicate({ id: null, permissions, collection: 'pages' })).toBe(false)
    expect(
      canDuplicate({
        id: 4,
        permissions: { collections: { pages: { create: false } } },
        collection: 'pages',
      }),
    ).toBe(false)
    expect(canDuplicate({ id: 4, permissions: null, collection: 'pages' })).toBe(false)
  })

  it('stays out of drawers, where opening the copy would leave the screen underneath', () => {
    const permissions = { collections: { pages: { create: true } } }
    expect(canDuplicate({ id: 4, permissions, collection: 'pages', inDrawer: true })).toBe(false)
    expect(canDuplicate({ id: 4, permissions, collection: 'pages', inDrawer: false })).toBe(true)
  })

  it('hides Payload’s own Duplicate only where ours is in the same menu', () => {
    // Sites that sync the core without duplicatePlugin keep Payload's own
    const scss = fs.readFileSync(path.join(process.cwd(), 'src/core/admin/core.scss'), 'utf8')
    const rules = scss
      .split('\n')
      .filter((line) => line.includes('#action-duplicate') && line.includes('{'))
    expect(rules.length).toBeGreaterThan(0)
    for (const rule of rules) expect(rule).toContain(':has(#action-duplicate-with-name)')
  })

  it('opens the copy in the admin', () => {
    expect(adminEditPath('case-studies', 12)).toBe('/admin/collections/case-studies/12')
    expect(adminEditPath('pages', 3, '/cms')).toBe('/cms/collections/pages/3')
  })
})

describe('duplicate: the plugin', () => {
  const config = () =>
    ({
      collections: [
        { slug: 'pages', fields: [], versions: { drafts: true } },
        { slug: 'categories', fields: [] },
        { slug: 'users', fields: [], auth: true },
        { slug: 'media', fields: [], upload: true, versions: { drafts: true } },
        { slug: 'form-submissions', fields: [], versions: { drafts: true } },
      ],
    }) as unknown as Config

  const bySlug = (out: Config, slug: string) => out.collections!.find((c) => c.slug === slug)!

  it('gives a listed collection its buttons and keeps Payload’s duplicate on', () => {
    const out = duplicatePlugin(['pages'])(config()) as Config
    const pagesOut = bySlug(out, 'pages')
    expect(pagesOut.disableDuplicate).toBeFalsy()
    expect(pagesOut.admin?.components?.edit?.editMenuItems).toEqual([
      '@/core/duplicate/admin/DuplicateMenuItem#DuplicateMenuItem',
    ])
    // Above the table: inside the list's selection, which the header's actions are not
    expect(pagesOut.admin?.components?.beforeListTable).toEqual([
      {
        path: '@/core/duplicate/admin/DuplicateListAction#DuplicateListAction',
        clientProps: { collection: 'pages' },
      },
    ])
  })

  it('mounts the popup once for the whole admin', () => {
    const out = duplicatePlugin(['pages'])(config()) as Config
    expect(out.admin?.components?.providers).toEqual([
      '@/core/duplicate/admin/DuplicateHost#DuplicateHost',
    ])
    const none = duplicatePlugin([])(config()) as Config
    expect(none.admin?.components?.providers ?? []).toEqual([])
  })

  it('turns Payload’s duplicate off everywhere else', () => {
    const out = duplicatePlugin(['pages'])(config()) as Config
    for (const slug of ['categories', 'users', 'media', 'form-submissions'])
      expect(bySlug(out, slug).disableDuplicate).toBe(true)
  })

  it('keeps what a collection already has in those slots', () => {
    const start = config()
    start.collections![0].admin = { components: { edit: { editMenuItems: ['@/x#Y'] } } }
    const out = duplicatePlugin(['pages'])(start) as Config
    expect(bySlug(out, 'pages').admin?.components?.edit?.editMenuItems).toHaveLength(2)
  })

  it('refuses collections that must not be copied', () => {
    expect(() => duplicatePlugin(['categories'])(config())).toThrow(/categories.*drafts/)
    expect(() => duplicatePlugin(['users'])(config())).toThrow(/users/)
    expect(() => duplicatePlugin(['media'])(config())).toThrow(/media/)
    expect(() => duplicatePlugin(['form-submissions'])(config())).toThrow(/form-submissions/)
    expect(() => duplicatePlugin(['nope'])(config())).toThrow(/nope/)
  })
})

describe('duplicate: typing in the popup', () => {
  it('lets the slug follow the name until it is typed in by hand', () => {
    let state = { name: 'Home (copy)', slug: 'home-copy', slugTouched: false }
    state = typeName(state, 'Home for charities')
    expect(state.slug).toBe('home-for-charities')
    state = typeSlug(state, 'charities')
    state = typeName(state, 'Home for charities and schools')
    expect(state).toEqual({
      name: 'Home for charities and schools',
      slug: 'charities',
      slugTouched: true,
    })
  })
})
