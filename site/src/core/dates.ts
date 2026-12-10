import { site } from '@/site.config'

// Dates as the site shows them, in its own time zone (src/site.config.ts). No server code.

/** The day in the site's time zone, as YYYY-MM-DD (sorting, year filters, "is it past"). */
export const localDay = (date: Date | string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: site.timeZone }).format(new Date(date))

/** "14 October 2026" */
export const formatLongDate = (iso: string) =>
  new Date(iso).toLocaleDateString(site.locale, {
    day: 'numeric',
    month: 'long',
    timeZone: site.timeZone,
    year: 'numeric',
  })
