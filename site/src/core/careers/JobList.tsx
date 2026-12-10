'use client'

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React, { useMemo, useState } from 'react'

import { coreUi } from '@/core.ui'
import { site } from '@/site.config'

import { cn } from '../cn'

export type JobCardData = {
  id: number | string
  href: string
  title: string
  kicker: string
  meta: string
  summary: string
  requirements: string[]
  location: string
  employmentType: string
  employmentLabel: string
  licences: { value: string; label: string }[]
}

type Option = { value: string; label: string }

const unique = (options: Option[]) =>
  [...new Map(options.map((o) => [o.value, o])).values()].sort((a, b) =>
    a.label.localeCompare(b.label),
  )

const qualification = site.careers?.qualification ?? null

/**
 * The role cards plus filters (the careers module). Filtering happens in the browser: a single
 * employer has a handful of roles, so the server sends them all. A filter only shows when the open
 * roles differ on it. Drawn with the site's classes (src/core.ui.ts), with `job-*` class hooks a
 * site's CSS can add to.
 */
export const JobList: React.FC<{
  jobs: JobCardData[]
  showFilters: boolean
  applyLabel: string
  emptyMessage?: string | null
}> = ({ jobs, showFilters, applyLabel, emptyMessage }) => {
  const [location, setLocation] = useState('')
  const [licence, setLicence] = useState('')
  const [type, setType] = useState('')

  const filters = useMemo(() => {
    const list = [
      {
        key: 'location',
        label: 'Location',
        all: 'All locations',
        value: location,
        set: setLocation,
        options: unique(jobs.map((j) => ({ value: j.location, label: j.location }))),
      },
      {
        key: 'licence',
        label: qualification?.label || 'Licence',
        all: `Any ${(qualification?.label || 'licence').toLowerCase()}`,
        value: licence,
        set: setLicence,
        options: unique(jobs.flatMap((j) => j.licences)),
      },
      {
        key: 'type',
        label: 'Employment type',
        all: 'All types',
        value: type,
        set: setType,
        options: unique(jobs.map((j) => ({ value: j.employmentType, label: j.employmentLabel }))),
      },
    ]
    return showFilters ? list.filter((f) => f.options.length > 1) : []
  }, [jobs, showFilters, location, licence, type])

  const shown = jobs.filter(
    (j) =>
      (!location || j.location === location) &&
      (!licence || j.licences.some((l) => l.value === licence)) &&
      (!type || j.employmentType === type),
  )
  const filtering = Boolean(location || licence || type)

  if (!jobs.length) {
    return emptyMessage ? (
      <div className={cn('job-card mt-9 p-6', coreUi.card)}>
        <p>{emptyMessage}</p>
      </div>
    ) : null
  }

  return (
    <>
      {filters.length > 0 && (
        <div
          aria-label="Filter roles"
          className="job-filters mt-9 flex flex-wrap items-end gap-4"
          role="group"
        >
          {filters.map((f) => (
            <div className="flex min-w-48 flex-col gap-2" key={f.key}>
              <label className={coreUi.label} htmlFor={`job-filter-${f.key}`}>
                {f.label}
              </label>
              <select
                className={coreUi.input}
                id={`job-filter-${f.key}`}
                onChange={(e) => f.set(e.target.value)}
                value={f.value}
              >
                <option value="">{f.all}</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
          {filtering && (
            <button
              className={cn('job-filters-clear min-h-11', coreUi.link)}
              onClick={() => {
                setLocation('')
                setLicence('')
                setType('')
              }}
              type="button"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
      <p aria-live="polite" className="sr-only">
        {filtering ? `${shown.length} of ${jobs.length} roles shown` : ''}
      </p>
      <div className={cn('grid gap-6 md:grid-cols-2', filters.length ? 'mt-8' : 'mt-9')}>
        {shown.map((job) => (
          <div className={cn('job-card flex flex-col p-6', coreUi.card)} key={job.id}>
            <div className={cn('job-kicker', coreUi.eyebrow)}>{job.kicker}</div>
            <h3 className={cn('job-title mt-3', coreUi.heading3)}>
              <Link href={job.href}>{job.title}</Link>
            </h3>
            {job.meta && <p className={cn('job-meta mt-2', coreUi.muted)}>{job.meta}</p>}
            <p className="mt-4">{job.summary}</p>
            {job.requirements.length > 0 && (
              <ul className="job-needs mt-4 flex flex-wrap gap-2">
                {job.requirements.map((r) => (
                  <li className={coreUi.badge} key={r}>
                    {r}
                  </li>
                ))}
              </ul>
            )}
            <Link
              aria-label={`${applyLabel}: ${job.title}`}
              className={cn('mt-6 self-start', coreUi.buttonSecondary)}
              href={`${job.href}#apply`}
            >
              {applyLabel} <ArrowRight className="size-4" />
            </Link>
          </div>
        ))}
        {!shown.length && (
          <div className={cn('job-card p-6 md:col-span-2', coreUi.card)}>
            <p>No open roles match these filters.</p>
          </div>
        )}
      </div>
    </>
  )
}
