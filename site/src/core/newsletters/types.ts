// A newsletter as the core reads it. Loose on purpose: the generated types only have Newsletters
// with the module, and each site adds its own sections (src/core.newsletters.ts).

/** One section of a newsletter: its type, "Include", and its own fields. */
export type NewsletterSectionData = {
  blockType: string
  id?: string | null
  include?: boolean | null
  [field: string]: unknown
}

export type NewsletterDoc = {
  id: number
  title: string
  subject: string
  preheader?: string | null
  sections?: NewsletterSectionData[] | null
  sendStatus?: 'draft' | 'sending' | 'scheduled' | 'sent' | null
  scheduledFor?: string | null
  sentAt?: string | null
  broadcastId?: string | null
  _status?: 'draft' | 'published' | null
}

/** Email → Newsletter → Wording. */
export type NewsletterWording = {
  nameFallback: string
  unsubscribe: string
  why: string
}
