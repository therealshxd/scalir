import type { PublicCollection } from '../seo/content'

import { formatPay, jobQualifications, qualificationSummary } from './jobs'
import { jobPath } from './paths'

/**
 * Jobs in the sitemap, llms.txt and redirects (with the module: src/core/modules.ts). Public read
 * access already limits them to open jobs.
 */
export const careersContent: PublicCollection = {
  slug: 'jobs' as PublicCollection['slug'],
  label: 'Open roles',
  path: jobPath,
  priority: 0.5,
  llms: {
    sort: '_order',
    summary: (job) => {
      const details = [
        job.location,
        formatPay(job.pay),
        qualificationSummary(jobQualifications(job)),
      ].filter(Boolean)
      return `${job.summary ?? ''}${details.length ? ` (${details.join('; ')})` : ''}`
    },
  },
  feature: 'careers',
}
