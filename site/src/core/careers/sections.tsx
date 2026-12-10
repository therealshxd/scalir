import React from 'react'

import { coreUi } from '@/core.ui'
import { site } from '@/site.config'

import { cn } from '../cn'
import { featureEnabled } from '../features'
import { ApplicationForm } from './ApplicationForm'
import { getCareersSettings, getOpenJobs } from './data'
import { JobList, type JobCardData } from './JobList'
import {
  employmentTypeLabel,
  formatPay,
  jobPath,
  jobQualifications,
  qualificationLabel,
} from './jobs'

type Header = { eyebrow?: string | null; heading?: string | null; description?: string | null }

/** A careers section's heading, unless the site draws its own (`header`). */
function SectionHeading({ eyebrow, heading, description }: Header) {
  if (!eyebrow && !heading && !description) return null
  return (
    <div>
      {eyebrow && <p className={coreUi.eyebrow}>{eyebrow}</p>}
      {heading && <h2 className={cn(eyebrow && 'mt-3', coreUi.heading2)}>{heading}</h2>}
      {description && <p className={cn('mt-4 max-w-2xl', coreUi.lead)}>{description}</p>}
    </div>
  )
}

/**
 * Open roles (the careers module): every open job as a card, with filters. `header` is the site's
 * own section header when its block uses its own header fields; otherwise the core draws the
 * heading. Nothing while the module is off (Site settings → Features).
 */
export async function JobListingsSection({
  showFilters,
  applyLabel,
  emptyMessage,
  anchor,
  header,
  ...heading
}: Header & {
  showFilters?: boolean | null
  applyLabel: string
  emptyMessage?: string | null
  anchor?: string | null
  header?: React.ReactNode
}) {
  if (!(await featureEnabled('careers'))) return null
  const jobs = await getOpenJobs()
  const cards: JobCardData[] = jobs.map((job) => ({
    id: job.id,
    href: jobPath(job) ?? '/careers',
    title: job.title,
    kicker: job.shiftPattern || employmentTypeLabel(job.employmentType),
    meta: [job.location, formatPay(job.pay)].filter(Boolean).join(' · '),
    summary: job.summary,
    requirements: (job.requirements || []).map((r) => r.text),
    location: job.location,
    employmentType: job.employmentType,
    employmentLabel: employmentTypeLabel(job.employmentType),
    licences: jobQualifications(job).map((l) => ({
      value: l,
      label: l === 'none' ? site.careers?.qualification?.noneLabel || '' : qualificationLabel(l),
    })),
  }))

  return (
    <section className={coreUi.section} id={anchor || undefined}>
      <div className={coreUi.container}>
        {header ?? <SectionHeading {...heading} />}
        <JobList
          applyLabel={applyLabel}
          emptyMessage={emptyMessage}
          jobs={cards}
          showFilters={Boolean(showFilters)}
        />
      </div>
    </section>
  )
}

/**
 * The application form section: the heading and intro beside the form, which offers the open roles
 * or a general application. Nothing while the module is off.
 */
export async function ApplicationFormSection({
  id,
  intro,
  anchor,
  header,
  ...heading
}: Header & {
  /** The block's own id: each form's field ids start with it, so two forms never share them */
  id?: string | null
  intro?: string | null
  anchor?: string | null
  header?: React.ReactNode
}) {
  if (!(await featureEnabled('careers'))) return null
  const [jobs, careers] = await Promise.all([getOpenJobs(), getCareersSettings()])
  return (
    <section className={coreUi.section} id={anchor || undefined}>
      <div className={cn(coreUi.container, 'grid gap-12 md:grid-cols-[1fr_1.5fr]')}>
        <div>
          {header ?? <SectionHeading {...heading} />}
          {intro && <p className={cn('mt-6', coreUi.muted)}>{intro}</p>}
        </div>
        <ApplicationForm
          prefix={`apply-${id || anchor || 'form'}`}
          roles={jobs.map((j) => ({ id: j.id, title: j.title }))}
          text={careers.form}
        />
      </div>
    </section>
  )
}
