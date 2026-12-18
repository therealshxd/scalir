// @vitest-environment node
import type { CollectionConfig, Config, PayloadRequest } from 'payload'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// The site config as each test sets it: with or without a full admin role
const siteConfig = vi.hoisted(() => ({
  fullAdminRole: undefined as { field: string; value: string } | undefined,
}))
vi.mock('@/site.config', async (importOriginal) => {
  const { site } = await importOriginal<typeof import('@/site.config')>()
  return {
    site: Object.defineProperty({ ...site }, 'fullAdminRole', {
      get: () => siteConfig.fullAdminRole,
    }),
  }
})
// corePlugins reads the site's content config
vi.mock('@/core.content', () => ({ publicCollections: [] }))

import {
  adminAccessByDefault,
  fullAdminOnly,
  fullAdminOnlyField,
  isAdmin,
  isFullAdmin,
} from '@/core/access'
import { extendCollection } from '@/core/extend'

const admin = { collection: 'users', id: 1, roles: ['admin'] }
const editor = { collection: 'users', id: 2, roles: ['editor'] }
const customer = { collection: 'customers', id: 3, roles: ['admin'] }

const asReq = (user: unknown) => ({ req: { user } as unknown as PayloadRequest })

describe('full admins', () => {
  beforeEach(() => {
    siteConfig.fullAdminRole = undefined
  })

  it('counts every admin as a full admin when the site names no role', () => {
    expect(isFullAdmin(admin)).toBe(true)
    expect(isFullAdmin(editor)).toBe(true)
    expect(isFullAdmin(customer)).toBe(false)
    expect(isFullAdmin(null)).toBe(false)
  })

  it('counts only admins holding the role when the site names one', () => {
    siteConfig.fullAdminRole = { field: 'roles', value: 'admin' }
    expect(isFullAdmin(admin)).toBe(true)
    expect(isFullAdmin(editor)).toBe(false)
    // Still an admin for the content
    expect(isAdmin(editor)).toBe(true)
    // Another kind of log-in never counts, whatever its roles
    expect(isFullAdmin(customer)).toBe(false)
  })

  it('reads a role kept in a plain text field', () => {
    siteConfig.fullAdminRole = { field: 'role', value: 'owner' }
    expect(isFullAdmin({ collection: 'users', id: 4, role: 'owner' })).toBe(true)
    expect(isFullAdmin({ collection: 'users', id: 5, role: 'editor' })).toBe(false)
    expect(isFullAdmin({ collection: 'users', id: 6 })).toBe(false)
  })

  it('makes an access rule left unset full admins only, but lets every admin into the admin', async () => {
    siteConfig.fullAdminRole = { field: 'roles', value: 'admin' }
    const built = (await adminAccessByDefault()({
      collections: [
        { slug: 'notes', fields: [] },
        { slug: 'users', auth: true, fields: [{ name: 'roles', type: 'select', hasMany: true }] },
      ],
    } as unknown as Config)) as Config
    const notes = built.collections!.find((c) => c.slug === 'notes')!
    const users = built.collections!.find((c) => c.slug === 'users')!
    expect(notes.access!.read).toBe(fullAdminOnly)
    expect(await notes.access!.read!(asReq(editor) as never)).toBe(false)
    expect(await notes.access!.read!(asReq(admin) as never)).toBe(true)
    expect(await users.access!.admin!(asReq(editor) as never)).toBe(true)
  })
})

describe('the full admin role', () => {
  beforeEach(() => {
    siteConfig.fullAdminRole = { field: 'roles', value: 'admin' }
  })
  const withUsers = (fields: unknown[]) =>
    ({ collections: [{ slug: 'users', auth: true, fields }] }) as unknown as Config

  it('stops at start when the admins have no such field, rather than locking everyone out', () => {
    expect(() => adminAccessByDefault()(withUsers([{ name: 'role', type: 'text' }]))).toThrow(
      /"roles"/,
    )
  })

  it('finds the field inside a row or an unnamed tab', () => {
    const inRow = [{ type: 'row', fields: [{ name: 'roles', type: 'select', hasMany: true }] }]
    const inTab = [
      { type: 'tabs', tabs: [{ label: 'Access', fields: [{ name: 'roles', type: 'text' }] }] },
    ]
    expect(() => adminAccessByDefault()(withUsers(inRow))).not.toThrow()
    expect(() => adminAccessByDefault()(withUsers(inTab))).not.toThrow()
  })

  it('keeps the two-factor settings, reading and changing, for full admins', async () => {
    const { coreTabs } = await import('@/core/settings/tabs')
    const security = coreTabs().find((tab) => tab.label === 'Security') as {
      fields: { access?: { read?: unknown; update?: unknown } }[]
    }
    const guarded = security.fields.find((f) => f.access?.update)
    expect(guarded?.access?.read).toBe(fullAdminOnlyField)
    expect(guarded?.access?.update).toBe(fullAdminOnlyField)
  })
})

describe('extendCollection', () => {
  const config = {
    collections: [
      { slug: 'form-submissions', fields: [{ name: 'form', type: 'text' }] },
      { slug: 'pages', fields: [] },
    ],
  } as unknown as Config

  it('changes only the named collection', async () => {
    const built = (await extendCollection('form-submissions', (c: CollectionConfig) => ({
      ...c,
      fields: [...c.fields, { name: 'personalRecordId', type: 'text' }],
    }))(config)) as Config
    const submissions = built.collections!.find((c) => c.slug === 'form-submissions')!
    expect(submissions.fields.map((f) => ('name' in f ? f.name : ''))).toEqual([
      'form',
      'personalRecordId',
    ])
    expect(built.collections!.find((c) => c.slug === 'pages')!.fields).toEqual([])
  })

  it('stops at start when the collection isn’t there', () => {
    expect(() => extendCollection('form-submision', (c) => c)(config)).toThrow(
      /no "form-submision" collection/,
    )
  })
})

describe('form submissions', () => {
  beforeEach(() => {
    siteConfig.fullAdminRole = undefined
  })

  const submissionsFrom = async (sender?: boolean) => {
    const { corePlugins } = await import('@/core/plugins')
    let config = { collections: [], globals: [] } as unknown as Config
    for (const plugin of corePlugins(sender === undefined ? {} : { formSubmissions: { sender } }))
      config = (await plugin(config)) as Config
    return config.collections!.find((c) => c.slug === 'form-submissions')!
  }
  const names = (c: CollectionConfig) => c.fields.map((f) => ('name' in f ? f.name : ''))

  it('keeps who it is from on the submission unless the site says not to', async () => {
    const withSender = await submissionsFrom()
    expect(names(withSender)).toContain('sender')
    expect(withSender.admin?.useAsTitle).toBe('sender')

    const without = await submissionsFrom(false)
    expect(names(without)).not.toContain('sender')
    expect(without.admin?.useAsTitle).toBeUndefined()
    expect(without.admin?.defaultColumns).toEqual(['form', 'createdAt'])
  })

  it('are read by full admins only, and only they choose who form emails go to', async () => {
    siteConfig.fullAdminRole = { field: 'roles', value: 'admin' }
    const { corePlugins } = await import('@/core/plugins')
    let config = {
      collections: [
        { slug: 'users', auth: true, fields: [{ name: 'roles', type: 'select', hasMany: true }] },
      ],
      globals: [],
    } as unknown as Config
    for (const plugin of corePlugins()) config = (await plugin(config)) as Config
    const bySlug = (slug: string) => config.collections!.find((c) => c.slug === slug)!

    const read = bySlug('form-submissions').access!.read!
    expect(await read(asReq(editor) as never)).toBe(false)
    expect(await read(asReq(admin) as never)).toBe(true)

    const emails = bySlug('forms').fields.find((f) => 'name' in f && f.name === 'emails') as {
      access?: Record<string, unknown>
    }
    for (const rule of ['create', 'read', 'update'])
      expect(emails.access?.[rule]).toBe(fullAdminOnlyField)
  })
}, 30_000)
