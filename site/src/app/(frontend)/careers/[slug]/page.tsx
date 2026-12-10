import type { Metadata } from 'next'

import { BadgeCheck } from 'lucide-react'
import { draftMode } from 'next/headers'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'

import { LivePreviewListener } from '@/components/LivePreviewListener'
import { PageEnd, PageHeader } from '@/components/PageHeader'
import RichText from '@/components/RichText'
import { coreUi } from '@/core.ui'
import { site } from '@/site.config'
import { getCachedGlobal } from '@/core/cache'
import { ApplicationForm } from '@/core/careers/ApplicationForm'
import { getCareersSettings, getJobBySlug } from '@/core/careers/data'
import {
  employmentTypeLabel,
  formatPay,
  isJobOpen,
  jobQualifications,
  qualificationSummary,
} from '@/core/careers/jobs'
import { jobPath } from '@/core/careers/paths'
import { jobPostingJsonLd } from '@/core/careers/schema'
import { cn } from '@/core/cn'
import { formatLongDate } from '@/core/dates'
import { featureEnabled } from '@/core/features'
import { PayloadRedirects } from '@/core/redirects'
import { JsonLd } from '@/core/seo/JsonLd'
import { buildMeta } from '@/core/seo/meta'
import { breadcrumbSchema } from '@/core/seo/schema'

type Args = { params: Promise<{ slug?: string }> }

/**
 * A job at /careers/[slug] (the careers module): the site's page header with the key facts, the
 * description and requirements, and the application form. Closed and expired jobs keep their
 * address but say the role is no longer available. Not found while the module is off.
 */
export default async function JobPage({ params }: Args) {
  const { slug = '' } = await params
  const url = `/careers/${slug}`
  if (!(await featureEnabled('careers'))) notFound()
  const { isEnabled: draft } = await draftMode()
  const job = await getJobBySlug(decodeURIComponent(slug))
  if (!job) return <PayloadRedirects url={url} />

  const careers = await getCareersSettings()
  const text = careers.jobPage
  const labels = text?.factLabels
  // Live preview of a draft shows the job as it will look once published
  const open = isJobOpen(draft ? { ...job, _status: 'published' } : job)
  const kicker = job.shiftPattern || employmentTypeLabel(job.employmentType)
  const back = { href: '/careers#roles', label: text?.backLabel || 'All open roles' }

  if (!open) {
    return (
      <>
        {draft && <LivePreviewListener />}
        <PageHeader
          back={back}
          eyebrow={kicker}
          intro={[text?.closedHeading || 'This role is no longer available.', text?.closedText]
            .filter(Boolean)
            .join(' ')}
          title={job.title}
        >
          <div className="mt-8">
            <Link className={coreUi.button} href="/careers#roles">
              {text?.openRolesButton || 'See open roles'}
            </Link>
          </div>
        </PageHeader>
        <PageEnd />
      </>
    )
  }

  const settings = await getCachedGlobal('site-settings', 1)()
  const facts = [
    [labels?.location || 'Location', job.location],
    [labels?.type || 'Hours', employmentTypeLabel(job.employmentType)],
    [labels?.pay || 'Pay', formatPay(job.pay)],
    [
      labels?.licence || site.careers?.qualification?.label || 'Licence',
      qualificationSummary(jobQualifications(job)),
    ],
    [labels?.closing || 'Closing date', job.closingDate ? formatLongDate(job.closingDate) : ''],
  ].filter(([, value]) => value)
  const requirements = job.requirements || []

  return (
    <>
      <PayloadRedirects disableNotFound url={url} />
      {draft && <LivePreviewListener />}
      <JsonLd
        data={[
          jobPostingJsonLd(job, settings),
          breadcrumbSchema([
            ['Home', '/'],
            ['Careers', '/careers'],
            [job.title, url],
          ]),
        ]}
      />
      <PageHeader
        aside={
          facts.length > 0 && (
            <dl className={cn('job-facts p-6', coreUi.card)}>
              {facts.map(([label, value], i) => (
                <div className={cn(i > 0 && 'mt-4')} key={label}>
                  <dt className={coreUi.eyebrow}>{label}</dt>
                  <dd className="mt-1">{value}</dd>
                </div>
              ))}
            </dl>
          )
        }
        back={back}
        eyebrow={kicker}
        intro={job.summary}
        title={job.title}
      >
        <div className="mt-8">
          <a className={coreUi.button} href="#apply">
            {text?.applyButton || 'Apply now'}
          </a>
        </div>
      </PageHeader>

      {(job.description || requirements.length > 0) && (
        <section className={coreUi.section}>
          <div className={cn(coreUi.container, 'max-w-3xl space-y-10')}>
            {job.description && (
              <div>
                {text?.detailsHeading && (
                  <h2 className={cn('job-section-heading mb-4', coreUi.heading3)}>
                    {text.detailsHeading}
                  </h2>
                )}
                <RichText data={job.description as React.ComponentProps<typeof RichText>['data']} />
              </div>
            )}
            {requirements.length > 0 && (
              <div>
                {text?.requirementsHeading && (
                  <h2 className={cn('job-section-heading mb-4', coreUi.heading3)}>
                    {text.requirementsHeading}
                  </h2>
                )}
                <ul className="job-requirements flex flex-col gap-3">
                  {requirements.map((r, i) => (
                    <li className="flex gap-3" key={r.id ?? i}>
                      <BadgeCheck
                        aria-hidden="true"
                        className="mt-1 size-4 shrink-0 text-primary"
                      />
                      {r.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      <section className={coreUi.section} id="apply">
        <div className={cn(coreUi.container, 'grid gap-12 md:grid-cols-[1fr_1.5fr]')}>
          <div>
            {text?.applyEyebrow && <p className={coreUi.eyebrow}>{text.applyEyebrow}</p>}
            {text?.applyHeading && (
              <h2 className={cn('mt-3 whitespace-pre-line', coreUi.heading2)}>
                {text.applyHeading}
              </h2>
            )}
            {text?.applyIntro && <p className={cn('mt-6', coreUi.muted)}>{text.applyIntro}</p>}
          </div>
          <ApplicationForm
            job={{ id: job.id, title: job.title }}
            prefix="apply"
            text={careers.form}
          />
        </div>
      </section>
      <PageEnd />
    </>
  )
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug = '' } = await params
  if (!(await featureEnabled('careers'))) return {}
  const job = await getJobBySlug(decodeURIComponent(slug))
  if (!job) return {}
  const meta = await buildMeta({
    description: job.summary,
    meta: job.meta,
    path: jobPath(job) ?? '/careers',
    title: job.title,
  })
  // Closed and expired jobs stay reachable but out of search results
  return isJobOpen(job) ? meta : { ...meta, robots: { follow: true, index: false } }
}
