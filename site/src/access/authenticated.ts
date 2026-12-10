import type { AccessArgs } from 'payload'

import { isAdmin } from '@/core/access'
import type { User } from '@/payload-types'

type isAuthenticated = (args: AccessArgs<User>) => boolean

/** Admins only (src/core/access.ts). */
export const authenticated: isAuthenticated = ({ req: { user } }) => isAdmin(user)
