import type { CheckboxField } from 'payload'

/**
 * The launch switch, first in each site's `coming-soon` global (src/proxy.ts reads it from the
 * API). On unless switched off, so a new or restored site never opens by accident.
 */
export const comingSoonSwitchField: CheckboxField = {
  name: 'show',
  type: 'checkbox',
  label: 'Show the coming soon page',
  admin: {
    description:
      'While this is on, every public address shows this page and the rest of the site stays hidden; anyone logged in to the admin still sees the real site. Turn it off to launch the site: it takes a few seconds. A server with COMING_SOON=true keeps it on whatever this says.',
  },
  defaultValue: true,
}
