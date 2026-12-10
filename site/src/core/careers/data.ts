import configPromise from '@payload-config'
import { draftMode } from 'next/headers'
import { type CollectionSlug, getPayload } from 'payload'
import { cache } from 'react'

import { getCachedGlobal } from '../cache'
import type { CareersSettings, JobDoc } from './types'

const jobs = 'jobs' as CollectionSlug

/** Open jobs for the job list and the application form: featured first, then in admin order. */
export const getOpenJobs = cache(async () => {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: jobs,
    depth: 0,
    limit: 100,
    // Public read access already limits jobs to open ones
    overrideAccess: false,
    pagination: false,
    sort: ['-featured', '_order'],
  })
  return docs as unknown as JobDoc[]
})

/**
 * Any published job (open or not), so a closed one can say so. While previewing, the latest
 * draft.
 */
export const getJobBySlug = cache(async (slug: string) => {
  const { isEnabled: draft } = await draftMode()
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: jobs,
    depth: 1,
    draft,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: draft
      ? { slug: { equals: slug } }
      : { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
  })
  return (docs[0] as unknown as JobDoc) ?? null
})

/** Site settings → Careers. */
export const getCareersSettings = async () =>
  ((await getCachedGlobal('site-settings', 1)()) as unknown as { careers?: CareersSettings })
    .careers ?? {}
