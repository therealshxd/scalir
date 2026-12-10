import type { Media, SiteSetting } from '@/payload-types'
import { site } from '@/site.config'

import { originalImageUrl } from '../seo/meta'
import { getServerSideURL } from '../url'
import { jobPath } from './paths'
import type { JobDoc } from './types'

type LexicalNode = { text?: string; children?: LexicalNode[] }
const plainText = (node?: LexicalNode): string =>
  !node ? '' : (node.text ?? '') + ' ' + (node.children || []).map(plainText).join(' ')

const employmentTypes: Record<string, string[]> = {
  'full-time': ['FULL_TIME'],
  'part-time': ['PART_TIME'],
  'full-or-part-time': ['FULL_TIME', 'PART_TIME'],
  contract: ['CONTRACTOR'],
  temporary: ['TEMPORARY'],
  'zero-hours': ['PER_DIEM'],
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * schema.org JobPosting for Google's job search, on open job pages only.
 * Google wants the description as HTML, so it gets the summary, the
 * description's text and the requirements.
 */
export const jobPostingJsonLd = (job: JobDoc, settings: SiteSetting) => {
  const url = getServerSideURL()
  const company = settings.companyName || site.name
  const description = plainText((job.description as { root?: LexicalNode })?.root)
    .replace(/\s+/g, ' ')
    .trim()
  const requirements = (job.requirements || []).map((r) => r.text)
  // The logo from SEO → Business details for Google, else the site icon (as the organisation data)
  const logo =
    originalImageUrl(settings.seo?.organisation?.logo as Media | number | null | undefined) ??
    `${url}/icon.png`

  const data: Record<string, unknown> = {
    '@context': 'https://schema.org/',
    '@type': 'JobPosting',
    title: job.title,
    description: [
      `<p>${escapeHtml(job.summary)}</p>`,
      description && `<p>${escapeHtml(description)}</p>`,
      requirements.length &&
        `<ul>${requirements.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>`,
    ]
      .filter(Boolean)
      .join(''),
    identifier: { '@type': 'PropertyValue', name: company, value: String(job.id) },
    datePosted: job.postedAt || job.createdAt,
    hiringOrganization: {
      '@type': 'Organization',
      name: company,
      sameAs: url,
      logo,
    },
    jobLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: job.location,
        addressCountry: 'GB',
      },
    },
    directApply: true,
    url: url + jobPath(job),
  }

  if (job.employmentType && employmentTypes[job.employmentType]) {
    const types = employmentTypes[job.employmentType]
    data.employmentType = types.length === 1 ? types[0] : types
  }
  if (job.closingDate) data.validThrough = job.closingDate
  if (job.pay?.min || job.pay?.max) {
    data.baseSalary = {
      '@type': 'MonetaryAmount',
      currency: 'GBP',
      value: {
        '@type': 'QuantitativeValue',
        ...(job.pay.min && { minValue: job.pay.min }),
        ...(job.pay.max && { maxValue: job.pay.max }),
        ...(job.pay.min && !job.pay.max && { value: job.pay.min }),
        unitText: job.pay.period === 'year' ? 'YEAR' : 'HOUR',
      },
    }
  }
  return data
}
