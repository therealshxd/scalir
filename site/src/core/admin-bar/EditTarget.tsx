import configPromise from '@payload-config'
import { cookies } from 'next/headers'
import { getPayload } from 'payload'
import React from 'react'

import type { Config } from '@/payload-types'
import { site } from '@/site.config'

import { duplicateShape } from '../duplicate/shape'
import { SetEditTarget } from './SetEditTarget'

/**
 * Tells the admin bar which document this page shows, so it offers "Edit page" (or post, service
 * and so on), opening that document in the admin, and Duplicate where the collection is in
 * `site.duplicate`. Only for people logged in to the admin, as the admin bar is: visitors get
 * nothing from it.
 */
export async function EditTarget({
  collection,
  id,
}: {
  collection: keyof Config['collections']
  id: number | string
}) {
  if (!(await cookies()).has('payload-token')) return null
  let duplicate
  if (site.duplicate?.includes(collection)) {
    const payload = await getPayload({ config: configPromise })
    const config = payload.collections[collection]?.config
    if (config) duplicate = duplicateShape(config)
  }
  return <SetEditTarget collection={collection} duplicate={duplicate} id={String(id)} />
}
