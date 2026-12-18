import type { Access, Config, Field, FieldAccess, Plugin } from 'payload'

import { site } from '@/site.config'

import type { SiteConfig } from './site'

/** An admin user, as isAdmin and isFullAdmin find them. */
export type AdminUser = { collection: 'users'; email?: string | null; id: number | string }

/**
 * An admin: logged in to the admin (the Users collection). Every admin-only rule checks this rather
 * than "anyone logged in", so no other kind of log-in (a shop customer, say) can ever count as an
 * admin. A log-in still waiting for its two-factor code isn't logged in at all yet
 * (./two-factor/logins.ts).
 */
export const isAdmin = (user: unknown): user is AdminUser =>
  Boolean(user) && (user as { collection?: unknown }).collection === 'users'

/** Admins only. */
export const adminOnly: Access = ({ req: { user } }) => isAdmin(user)

/** Field-level version (field access has its own type). */
export const adminOnlyField: FieldAccess = ({ req: { user } }) => isAdmin(user)

/**
 * A full admin: an admin who may see personal data and change email and security settings. Every
 * admin is one unless the site names a role for it (`site.fullAdminRole`, e.g. Jobs Surrey's
 * `admin`, whose `editor`s keep to the content).
 */
export const isFullAdmin = (user: unknown): user is AdminUser => {
  if (!isAdmin(user)) return false
  const role = (site as SiteConfig).fullAdminRole
  if (!role) return true
  const held = (user as Record<string, unknown>)[role.field]
  return Array.isArray(held) ? held.includes(role.value) : held === role.value
}

/** Full admins only: personal data, email and security settings (see isFullAdmin). */
export const fullAdminOnly: Access = ({ req: { user } }) => isFullAdmin(user)

/** Field-level version. */
export const fullAdminOnlyField: FieldAccess = ({ req: { user } }) => isFullAdmin(user)

export const nobody: Access = () => false

/**
 * Any access rule a collection or global leaves unset becomes full admins only, instead of
 * Payload's default of anyone logged in. It runs after every other plugin (Payload runs plugins by
 * their `order`), so it covers the plugins' collections too (Form submissions among them).
 */
export const adminAccessByDefault = (): Plugin =>
  Object.assign(addAdminAccess, { order: Number.MAX_SAFE_INTEGER })

/** A field's name at the top of a collection, looking through rows, tabs and collapsibles. */
const hasTopField = (fields: Field[], name: string): boolean =>
  fields.some((f) =>
    'name' in f && f.name
      ? f.name === name
      : 'tabs' in f
        ? f.tabs.some((t) => !('name' in t && t.name) && hasTopField(t.fields, name))
        : 'fields' in f && hasTopField(f.fields, name),
  )

/**
 * A full admin role naming a field the admins don't have would make nobody a full admin, so the
 * server stops at start instead of locking everyone out of personal data with no clue why.
 */
const checkFullAdminRole = (config: Config) => {
  const role = (site as SiteConfig).fullAdminRole
  if (!role) return
  const slug = config.admin?.user ?? 'users'
  const users = config.collections?.find((c) => c.slug === slug)
  if (!users || !hasTopField(users.fields, role.field))
    throw new Error(
      `site.fullAdminRole names the field "${role.field}", which the ${slug} collection doesn't have.`,
    )
}

const addAdminAccess: Plugin = (config) => {
  checkFullAdminRole(config)
  return addDefaults(config)
}

const addDefaults = (config: Config): Config => ({
  ...config,
  collections: (config.collections ?? []).map((c) => ({
    ...c,
    access: {
      ...c.access,
      create: c.access?.create ?? fullAdminOnly,
      delete: c.access?.delete ?? fullAdminOnly,
      read: c.access?.read ?? fullAdminOnly,
      update: c.access?.update ?? fullAdminOnly,
      ...(c.versions && { readVersions: c.access?.readVersions ?? fullAdminOnly }),
      ...(c.auth && {
        admin: c.access?.admin ?? (({ req }) => isAdmin(req.user)),
        unlock: c.access?.unlock ?? fullAdminOnly,
      }),
    },
  })),
  globals: (config.globals ?? []).map((g) => ({
    ...g,
    access: {
      ...g.access,
      read: g.access?.read ?? fullAdminOnly,
      update: g.access?.update ?? fullAdminOnly,
      ...(g.versions && { readVersions: g.access?.readVersions ?? fullAdminOnly }),
    },
  })),
})
