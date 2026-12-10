import type { Media } from '@/payload-types'

// Careers records as the core reads them. Its own types, not the generated ones, so the core
// compiles in a site without the careers module (src/core/modules.ts).

export type JobDoc = {
  id: number
  title: string
  slug?: string | null
  location: string
  employmentType: string
  shiftPattern?: string | null
  qualifications?: string[] | null
  pay?: {
    min?: number | null
    max?: number | null
    period?: string | null
    text?: string | null
  } | null
  summary: string
  requirements?: { id?: string | null; text: string }[] | null
  description?: { root: unknown } | null
  vacancyStatus: string
  closingDate?: string | null
  featured?: boolean | null
  postedAt?: string | null
  _status?: 'draft' | 'published' | null
  meta?: {
    title?: string | null
    description?: string | null
    image?: Media | number | null
  } | null
  updatedAt: string
  createdAt: string
}

export type ApplicationDoc = {
  id: number
  name: string
  roleTitle?: string | null
  email: string
  phone: string
  registrationNumber?: string | null
  job?: JobDoc | number | null
  message?: string | null
  cv?: { id: number; url?: string | null } | number | null
  rightToWork?: boolean | null
  privacyConsent?: boolean | null
  reviewStatus?: string | null
  notes?: string | null
  createdAt: string
}

/** The application form's wording (Site settings → Careers → Application form). */
export type ApplicationFormText = {
  messagePlaceholder?: string | null
  privacyNote?: string | null
  rightToWorkLabel?: string | null
  consentLabel?: string | null
  submitLabel?: string | null
  successHeading?: string | null
  successText?: string | null
}

/** Site settings → Careers (./settings.ts). */
export type CareersSettings = {
  notifyEmails?: { email: string }[] | null
  retentionMonths?: number | null
  confirmation?: { subject?: string | null; message?: string | null } | null
  form?: ApplicationFormText | null
  jobPage?: {
    backLabel?: string | null
    applyButton?: string | null
    openRolesButton?: string | null
    factLabels?: Record<'location' | 'type' | 'pay' | 'licence' | 'closing', string | null> | null
    detailsHeading?: string | null
    requirementsHeading?: string | null
    applyEyebrow?: string | null
    applyHeading?: string | null
    applyIntro?: string | null
    closedHeading?: string | null
    closedText?: string | null
  } | null
}
