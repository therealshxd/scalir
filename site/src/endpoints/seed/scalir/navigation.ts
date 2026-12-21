// Header and footer links, from the old site's nav (App.svelte) and footer (Footer.svelte).
import { ROUTES } from './landing.data'
import { link, type Raw } from './blocks'

const FULL_APP_URL = 'https://app.scalir.org/'

export const header = (): Raw => ({
  navItems: [
    link('/#tool', 'Try Scalir'),
    link('/features', 'Features'),
    link('/roadmap', 'Roadmap'),
    link('/self-hosting', 'Self-hosting'),
    link('/download', 'Download'),
    link('/about', 'About'),
  ].map((l) => ({ ...l, link: { ...l.link, type: 'custom' } })),
  cta: { ...link(FULL_APP_URL, 'Open full app'), link: { ...link(FULL_APP_URL, 'Open full app').link, appearance: 'brand', arrow: true } },
})

const column = (heading: string, group: string, skipHome = false): Raw => ({
  heading,
  links: ROUTES.filter((r) => r.group === group && !(skipHome && r.id === 'home')).map((r) => link(r.path, r.crumb)),
})

export const footer = (): Raw => ({
  strapline: 'Scalir · private & free · open source · no uploads',
  columns: [
    column('Convert', 'convert'),
    column('Compress', 'compress'),
    column('Product', 'product', true),
    { heading: 'Legal', links: [link('/privacy', 'Privacy')] },
  ],
  bottomLine: 'Built by Shad · MIT licensed',
})
