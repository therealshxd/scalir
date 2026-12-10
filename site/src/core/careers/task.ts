import type { CollectionSlug, PayloadRequest, TaskConfig } from 'payload'

import type { CareersSettings } from './types'

/** Deletes applications and CVs older than Site settings → Careers → "Keep applications for". */
export const deleteExpiredApplications = async (req: PayloadRequest) => {
  const { payload } = req
  const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0, req })
  const months =
    (settings as unknown as { careers?: CareersSettings }).careers?.retentionMonths || 6
  const cutoff = new Date()
  cutoff.setMonth(cutoff.getMonth() - months)
  const before = { createdAt: { less_than: cutoff.toISOString() } }

  // Each deleted application deletes its own CV (Applications afterDelete)
  const applications = await payload.delete({
    collection: 'applications' as CollectionSlug,
    where: before,
    req,
  })
  // CVs left behind by an application that failed to save
  const cvs = await payload.delete({ collection: 'cvs' as CollectionSlug, where: before, req })

  const output = { applications: applications.docs.length, cvs: cvs.docs.length, months }
  if (output.applications || output.cvs) {
    payload.logger.info(
      `Retention: deleted ${output.applications} applications and ${output.cvs} other CVs older than ${months} months`,
    )
  }
  return output
}

// Nightly at 03:00 (server time). The `nightly` queue is run by the autoRun cron in the site's
// payload.config.ts, which lists this task with the careers module.
export const deleteOldApplications: TaskConfig<{
  input: object
  output: { applications: number; cvs: number; months: number }
}> = {
  slug: 'deleteOldApplications',
  label: 'Delete old applications',
  schedule: [{ cron: '0 3 * * *', queue: 'nightly' }],
  outputSchema: [
    { name: 'applications', type: 'number', required: true },
    { name: 'cvs', type: 'number', required: true },
    { name: 'months', type: 'number', required: true },
  ],
  retries: 2,
  handler: async ({ req }) => ({ output: await deleteExpiredApplications(req) }),
}
