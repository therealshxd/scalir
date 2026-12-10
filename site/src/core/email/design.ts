import type { Payload } from 'payload'

import type { EmailSetting, Media, SiteSetting } from '@/payload-types'

import { site } from '@/site.config'

import { findPlatform, socialPlatforms } from '../platforms'
import { getServerSideURL } from '../url'

import { colourHex, defaultColourNames, type ColourRole } from './palette'
import { defaultFooterText, defaultTitle, type Align, type EmailDesign } from './template'

type DesignFields = Partial<
  Pick<
    EmailSetting,
    | 'logo'
    | 'logoWidth'
    | 'title'
    | 'headerAlign'
    | 'footerAlign'
    | 'footerText'
    | 'showSocials'
    | ColourRole
  >
>

/** A path as a full address on the site; left as it is where the site's address isn't known. */
const absolute = (path: string, siteUrl: string) => {
  try {
    return new URL(path, siteUrl).toString()
  } catch {
    return path
  }
}

const align = (value: unknown): Align => (value === 'center' || value === 'right' ? value : 'left')

/**
 * The Email global's Design tab, ready to draw with renderEmail. No server code: the Live Preview
 * page builds the design with it too, from the unsaved form.
 */
export function toEmailDesign(
  design: DesignFields | null | undefined,
  { siteUrl, socials }: { siteUrl: string; socials: SiteSetting['socials'] },
): EmailDesign {
  const logo = typeof design?.logo === 'object' ? (design.logo as Media | null) : null
  // The uploaded logo, or else the site's own (src/site.config.ts → email.logo)
  const logoPath = logo?.url || site.email.logo
  return {
    colours: Object.fromEntries(
      (Object.keys(defaultColourNames) as ColourRole[]).map((role) => [
        role,
        colourHex(design?.[role], role),
      ]),
    ) as EmailDesign['colours'],
    footerAlign: align(design?.footerAlign),
    footerText: design?.footerText || defaultFooterText,
    headerAlign: align(design?.headerAlign),
    logoUrl: logoPath ? absolute(logoPath, siteUrl) : null,
    logoWidth: design?.logoWidth || 160,
    siteUrl,
    socials:
      design?.showSocials === false
        ? []
        : (socials ?? [])
            .filter((s) => s.url)
            .map((s) => ({
              label: findPlatform(socialPlatforms, s.platform)?.label ?? 'Link',
              url: s.url,
            })),
    title: design?.title ?? defaultTitle,
  }
}

export async function getEmailDesign(payload: Payload) {
  const [design, settings] = await Promise.all([
    payload.findGlobal({ slug: 'email-settings', depth: 1 }),
    payload.findGlobal({ slug: 'site-settings', depth: 0, select: { socials: true } }),
  ])
  return toEmailDesign(design, { siteUrl: getServerSideURL(), socials: settings.socials })
}
