import path from 'path'
import type {
  Access,
  CollectionAfterDeleteHook,
  CollectionConfig,
  CollectionSlug,
  Field,
} from 'payload'
import { slugField } from 'payload'

import { site } from '@/site.config'

import { adminOnly, fullAdminOnly, isAdmin, nobody } from '../access'
import { demoContent } from '../fields/demoContent'
import { seoTab } from '../fields/seo'
import { employmentTypeOptions, openJobsWhere, qualificationOptions } from './jobs'
import { jobPath } from './paths'

// The careers module's collections (src/core/modules.ts): Jobs, Applications and their private CVs.
// The site adds them to its Payload config only when it has the module.

const qualification = site.careers?.qualification ?? null

/** The admin's Preview and Live Preview for a job (the site's /next/preview route). */
const previewPath = (slug: string | null | undefined) =>
  slug
    ? `/next/preview?${new URLSearchParams({
        path: jobPath({ slug }) ?? '/careers',
        previewSecret: process.env.PREVIEW_SECRET || '',
      })}`
    : null

// Job vacancies at /careers/[slug] (the careers module), for one employer hiring for itself.
//
// Two separate switches, as in jobssurrey:
//   - Publish / Draft (`_status`): has the listing been approved for the site.
//   - Vacancy status (`vacancyStatus`): is the role still taking applications.
// A job is open when it is published, set to Open and its closing date (if
// any) hasn't passed. Expiry is worked out on every request, so nothing has
// to flip the status at midnight. (The field isn't called `status`: with
// drafts on, Postgres would merge its enum with `_status`.)

/** The public sees open jobs only; admins see everything. */
const readJobs: Access = ({ req: { user } }) => {
  if (isAdmin(user)) return true
  return openJobsWhere()
}

export const jobsCollection = (): CollectionConfig => ({
  slug: 'jobs',
  orderable: true,
  labels: { singular: 'Job', plural: 'Jobs' },
  access: {
    create: adminOnly,
    delete: adminOnly,
    read: readJobs,
    update: adminOnly,
  },
  defaultPopulate: {
    title: true,
    slug: true,
    // So links to an unpublished document can be hidden (src/components/Link)
    _status: true,
  },
  admin: {
    group: 'Careers',
    useAsTitle: 'title',
    defaultColumns: ['title', 'vacancyStatus', 'employmentType', 'closingDate', '_status'],
    description:
      'Open roles on the Careers page. A job shows on the site when it is published, its status is Open and its closing date hasn’t passed. Closed and expired jobs show a “no longer available” page. Drag to set the order on the Careers page (featured jobs come first).',
    livePreview: { url: ({ data }) => previewPath(data?.slug) },
    preview: (data) => previewPath(data?.slug as string | undefined),
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      maxLength: 120,
      label: 'Job title',
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Details',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'location',
                  type: 'text',
                  required: true,
                  defaultValue: site.locality ?? '',
                  admin: { width: '50%', description: 'Town or area, e.g. “London and UK-wide”.' },
                },
                {
                  name: 'employmentType',
                  type: 'select',
                  required: true,
                  options: employmentTypeOptions,
                  admin: { width: '50%' },
                },
              ],
            },
            {
              name: 'shiftPattern',
              type: 'text',
              admin: {
                description:
                  'Shown above the title on the job card, e.g. “Day and night shifts”. Leave blank to show the employment type.',
              },
            },
            // Only when the trade has licences (site.config.ts → careers.qualification)
            ...(qualification
              ? [
                  {
                    name: 'qualifications',
                    type: 'select',
                    hasMany: true,
                    label: `${qualification.label} required`,
                    options: qualificationOptions,
                    admin: {
                      description:
                        'Pick every one that qualifies for the role, or “None” if nothing is needed.',
                    },
                  } satisfies Field,
                ]
              : []),
            {
              name: 'pay',
              type: 'group',
              admin: {
                description:
                  'Leave the amounts blank to show the text instead, e.g. “Confirmed at offer stage”.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'min', type: 'number', min: 0, admin: { width: '25%', step: 0.01 } },
                    { name: 'max', type: 'number', min: 0, admin: { width: '25%', step: 0.01 } },
                    {
                      name: 'period',
                      type: 'select',
                      defaultValue: 'hour',
                      options: [
                        { label: 'Per hour', value: 'hour' },
                        { label: 'Per year', value: 'year' },
                      ],
                      admin: { width: '50%' },
                    },
                  ],
                },
                { name: 'text', type: 'text', label: 'Pay text' },
              ],
            },
            {
              name: 'summary',
              type: 'textarea',
              required: true,
              maxLength: 300,
              admin: { rows: 3, description: 'One or two sentences for the job card.' },
            },
            {
              name: 'requirements',
              type: 'array',
              labels: { singular: 'Requirement', plural: 'Requirements' },
              admin: {
                initCollapsed: true,
                description:
                  'Short items, shown as tags on the job card and as a list on the job page.',
              },
              fields: [{ name: 'text', type: 'text', required: true }],
            },
            {
              name: 'description',
              type: 'richText',
              admin: { description: 'The full job description on the job page.' },
            },
          ],
        },
        seoTab,
      ],
    },
    slugField(),
    {
      name: 'vacancyStatus',
      type: 'select',
      required: true,
      defaultValue: 'open',
      label: 'Vacancy status',
      options: [
        { label: 'Open', value: 'open' },
        { label: 'Closed', value: 'closed' },
      ],
      admin: {
        position: 'sidebar',
        description: 'Closed jobs stay in the admin but show “no longer available” on the site.',
      },
    },
    {
      name: 'closingDate',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMMM yyyy' },
        description: 'Optional. The job closes automatically at the end of this day.',
      },
      hooks: {
        // Store the end of the chosen day (UK time is close enough), so the
        // job stays open all day.
        beforeChange: [
          ({ value }) => {
            if (!value) return value
            const date = new Date(value)
            date.setUTCHours(23, 59, 59, 0)
            return date.toISOString()
          },
        ],
      },
    },
    {
      name: 'featured',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: 'Featured jobs are listed first on the Careers page.',
      },
    },
    {
      name: 'postedAt',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMMM yyyy' },
        description: 'Set automatically when first published.',
      },
      hooks: {
        beforeChange: [
          ({ siblingData, value }) =>
            !value && siblingData._status === 'published' ? new Date().toISOString() : value,
        ],
      },
    },
    demoContent,
  ],
  versions: {
    drafts: {
      autosave: { interval: 100 },
    },
    maxPerDoc: 50,
  },
})

/** Deleting an application (by hand or by the retention job) deletes its CV. */
const deleteCV: CollectionAfterDeleteHook = async ({ doc, req }) => {
  const cvId = typeof doc.cv === 'object' ? doc.cv?.id : doc.cv
  if (!cvId) return
  await req.payload.delete({ collection: 'cvs' as CollectionSlug, id: cvId, req }).catch((err) => {
    req.payload.logger.error({ err, msg: `Could not delete CV ${cvId} with its application` })
  })
}

// Job applications from the careers page and job pages. Only the apply route
// (src/app/(frontend)/next/apply) creates them; only logged-in editors can
// read them. They are deleted automatically after the period set in Site
// settings → Careers (./task.ts).
export const applicationsCollection = (): CollectionConfig => ({
  slug: 'applications',
  labels: { singular: 'Application', plural: 'Applications' },
  access: {
    create: nobody,
    read: fullAdminOnly,
    update: fullAdminOnly,
    delete: fullAdminOnly,
  },
  admin: {
    group: 'Careers',
    useAsTitle: 'name',
    defaultColumns: ['name', 'roleTitle', 'reviewStatus', 'registrationNumber', 'createdAt'],
    listSearchableFields: ['name', 'email', 'roleTitle'],
    description:
      'Applications sent from the website, as the applicant sent them; you can set Progress and add notes. Use “Download CSV” to export them. They are deleted automatically after the period set in Site settings → Careers.',
    components: {
      beforeListTable: ['@/core/careers/ExportApplications#ExportApplications'],
    },
  },
  defaultSort: '-createdAt',
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', required: true, admin: { width: '50%', readOnly: true } },
        {
          name: 'roleTitle',
          type: 'text',
          label: 'Role applied for',
          admin: { width: '50%', readOnly: true, description: 'As the applicant chose it.' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'email', type: 'email', required: true, admin: { width: '50%', readOnly: true } },
        { name: 'phone', type: 'text', required: true, admin: { width: '50%', readOnly: true } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'registrationNumber',
          type: 'text',
          label: qualification?.numberLabel || 'Registration number',
          admin: { width: '50%', readOnly: true },
        },
        {
          name: 'job',
          type: 'relationship',
          relationTo: 'jobs' as CollectionSlug,
          admin: { width: '50%', readOnly: true, description: 'Empty for a general application.' },
        },
      ],
    },
    {
      name: 'message',
      type: 'textarea',
      label: 'About them',
      admin: { rows: 6, readOnly: true },
    },
    {
      name: 'cv',
      type: 'upload',
      relationTo: 'cvs' as CollectionSlug,
      label: 'CV',
      admin: {
        readOnly: true,
        description: 'Click the file name to open the CV, then download it.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'rightToWork',
          type: 'checkbox',
          label: 'Confirmed right to work in the UK',
          admin: { width: '50%', readOnly: true },
        },
        {
          name: 'privacyConsent',
          type: 'checkbox',
          label: 'Agreed to the privacy notice',
          admin: { width: '50%', readOnly: true },
        },
      ],
    },
    {
      name: 'reviewStatus',
      type: 'select',
      label: 'Progress',
      defaultValue: 'new',
      options: [
        { label: 'New', value: 'new' },
        { label: 'Reviewed', value: 'reviewed' },
        { label: 'Interview', value: 'interview' },
        { label: 'Offered', value: 'offered' },
        { label: 'Hired', value: 'hired' },
        { label: 'Not progressed', value: 'rejected' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'notes',
      type: 'textarea',
      label: 'Internal notes',
      admin: { position: 'sidebar', rows: 6, description: 'Never shown to the applicant.' },
    },
  ],
  hooks: {
    afterDelete: [deleteCV],
  },
  timestamps: true,
})

export const CV_MAX_BYTES = 5 * 1024 * 1024

export const CV_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]

// CVs uploaded with job applications. Personal data, so they are kept out of
// `public/` (nothing serves them as static files) and only logged-in editors
// can read them, through Payload's file route. Only the apply route
// (src/app/(frontend)/next/apply) creates them. Deleting an application
// deletes its CV.
export const cvsCollection = (): CollectionConfig => ({
  slug: 'cvs',
  labels: { singular: 'CV', plural: 'CVs' },
  access: {
    create: nobody,
    read: fullAdminOnly,
    update: nobody,
    delete: fullAdminOnly,
  },
  admin: {
    group: 'Careers',
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'filesize', 'createdAt'],
    description:
      'CVs sent with applications. Private: only logged-in editors can open them. Open a CV from its application.',
  },
  upload: {
    // On disk: an absolute path from the working directory (/app in Docker), where the Dokploy
    // apps mount the `cvs` volume. With S3 storage they go to the bucket instead, served only
    // through Payload's access control (src/core/storage.ts)
    staticDir: path.resolve(process.cwd(), 'private/cvs'),
    mimeTypes: CV_MIME_TYPES,
    // Download rather than display in the admin's browser tab
    modifyResponseHeaders: ({ headers }) => {
      headers.set('Content-Disposition', 'attachment')
      headers.set('Cache-Control', 'private, no-store')
      headers.set('X-Robots-Tag', 'noindex')
      return headers
    },
  },
  fields: [],
})
