import type { Access } from 'payload'

import { isAdmin } from '@/core/access'

/** Admins see drafts too; everyone else sees what's published. */
export const authenticatedOrPublished: Access = ({ req: { user } }) => {
  if (isAdmin(user)) {
    return true
  }

  return {
    _status: {
      equals: 'published',
    },
  }
}
