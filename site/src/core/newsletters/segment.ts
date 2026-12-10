import { site } from '@/site.config'

/** The segment's name until Email → Newsletter says otherwise, e.g. acme-newsletter. */
export const DEFAULT_SEGMENT = `${
  site.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'site'
}-newsletter`
