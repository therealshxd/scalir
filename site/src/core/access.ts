import type { Access, FieldAccess, Plugin } from 'payload'

/**
 * An admin: logged in to the admin (the Users collection). Every admin-only rule checks this rather
 * than "anyone logged in", so no other kind of log-in (a shop customer, say) can ever count as an
 * admin. A log-in still waiting for its two-factor code isn't logged in at all yet
 * (./two-factor/logins.ts).
 */
export const isAdmin = (
  user: unknown,
): user is { collection: 'users'; email?: string | null; id: number | string } =>
  Boolean(user) && (user as { collection?: unknown }).collection === 'users'

/** Admins only. */
export const adminOnly: Access = ({ req: { user } }) => isAdmin(user)

/** Field-level version (field access has its own type). */
export const adminOnlyField: FieldAccess = ({ req: { user } }) => isAdmin(user)

export const nobody: Access = () => false

/**
 * Any access rule a collection or global leaves unset becomes admins only, instead of Payload's
 * default of anyone logged in. It runs after every other plugin (Payload runs plugins by their
 * `order`), so it covers the plugins' collections too.
 */
export const adminAccessByDefault = (): Plugin =>
  Object.assign(addAdminAccess, { order: Number.MAX_SAFE_INTEGER })

const addAdminAccess: Plugin = (config) => ({
  ...config,
  collections: (config.collections ?? []).map((c) => ({
    ...c,
    access: {
      ...c.access,
      create: c.access?.create ?? adminOnly,
      delete: c.access?.delete ?? adminOnly,
      read: c.access?.read ?? adminOnly,
      update: c.access?.update ?? adminOnly,
      ...(c.versions && { readVersions: c.access?.readVersions ?? adminOnly }),
      ...(c.auth && {
        admin: c.access?.admin ?? (({ req }) => isAdmin(req.user)),
        unlock: c.access?.unlock ?? adminOnly,
      }),
    },
  })),
  globals: (config.globals ?? []).map((g) => ({
    ...g,
    access: {
      ...g.access,
      read: g.access?.read ?? adminOnly,
      update: g.access?.update ?? adminOnly,
      ...(g.versions && { readVersions: g.access?.readVersions ?? adminOnly }),
    },
  })),
})
