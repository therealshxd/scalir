import type { Where } from 'payload'

import { site } from '@/site.config'

import type { JobDoc } from './types'

export { jobPath } from './paths'

// Shared by the Jobs collection, the careers sections and the job page. No server-only imports,
// so client components can use it too.

export const employmentTypeOptions = [
  { label: 'Full-time', value: 'full-time' },
  { label: 'Part-time', value: 'part-time' },
  { label: 'Full-time or part-time', value: 'full-or-part-time' },
  { label: 'Contract', value: 'contract' },
  { label: 'Temporary', value: 'temporary' },
  { label: 'Zero hours', value: 'zero-hours' },
]

const qualification = site.careers?.qualification ?? null

/** A job's required qualifications (empty when the project has none configured). */
export const jobQualifications = (job: object): string[] =>
  ((job as { qualifications?: string[] | null }).qualifications ?? []) as string[]

/** The licences or qualifications a job can require (site.config.ts), plus "None". */
export const qualificationOptions = qualification
  ? [...qualification.options, { label: 'None', value: 'none' }]
  : []

const labelFrom = (options: { label: string; value: string }[], value?: string | null) =>
  options.find((o) => o.value === value)?.label ?? ''

export const employmentTypeLabel = (value?: string | null) =>
  labelFrom(employmentTypeOptions, value)

export const qualificationLabel = (value?: string | null) => labelFrom(qualificationOptions, value)

/** "Licence A or Licence B", or "No licence needed" (wording from site.config.ts). */
export const qualificationSummary = (values?: string[] | null) => {
  if (!qualification) return ''
  const list = (values || []).filter((l) => l !== 'none')
  if (!list.length) return values?.includes('none') ? qualification.noneLabel : ''
  const labels = list.map(qualificationLabel)
  return labels.length === 1
    ? `${qualification.prefix}${labels[0]}`
    : `${qualification.prefix}${labels.slice(0, -1).join(', ')} or ${labels.at(-1)}`
}

const money = (n: number) =>
  `£${n.toLocaleString(site.locale, {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`

/** "£13.50 – £15 per hour", "From £28,000 per year" or the pay text. */
export const formatPay = (pay?: JobDoc['pay']) => {
  if (!pay) return ''
  const per = pay.period === 'year' ? 'per year' : 'per hour'
  if (pay.min && pay.max) return `${money(pay.min)} – ${money(pay.max)} ${per}`
  if (pay.min) return `From ${money(pay.min)} ${per}`
  if (pay.max) return `Up to ${money(pay.max)} ${per}`
  return pay.text || ''
}

/** Published, Open and not past the closing date (a Payload `where`). */
export const openJobsWhere = (): Where => ({
  and: [
    { _status: { equals: 'published' } },
    { vacancyStatus: { equals: 'open' } },
    {
      or: [
        { closingDate: { exists: false } },
        { closingDate: { greater_than_equal: new Date().toISOString() } },
      ],
    },
  ],
})

export const isJobOpen = (job: Pick<JobDoc, 'vacancyStatus' | 'closingDate' | '_status'>) =>
  job._status === 'published' &&
  job.vacancyStatus === 'open' &&
  (!job.closingDate || new Date(job.closingDate) >= new Date())
