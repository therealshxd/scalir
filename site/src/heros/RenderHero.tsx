import { MapPin } from 'lucide-react'
import React from 'react'

import { FormRenderer } from '@/core/forms/FormRenderer'
import { Icon } from '@/components/Icon'
import { CMSLink } from '@/components/Link'
import { Lines } from '@/components/Lines'
import { MediaImage } from '@/components/MediaImage'
import type { Page } from '@/payload-types'
import { mainPhone } from '@/core/contacts'
import { getSiteSettings } from '@/utilities/getGlobals'
import { cn } from '@/utilities/ui'

type HeroProps = Page['hero']

const Links: React.FC<{ links: HeroProps['links']; className: string }> = ({ links, className }) =>
  links && links.length > 0 ? (
    <div className={className}>
      {links.map(({ link, id }) => (
        <CMSLink key={id} {...link} />
      ))}
    </div>
  ) : null

// Homepage hero from the Lovable design (routes/index.tsx .hero)
const HomeHero: React.FC<HeroProps> = async (hero) => {
  const panel = hero.formPanel
  const form = panel?.enabled && typeof panel.form === 'object' ? panel.form : null

  return (
    <section className="hero">
      {/* Under a dark overlay, so a lighter file looks the same and loads sooner */}
      <MediaImage
        className="hero-photo"
        fill
        priority
        quality={60}
        resource={hero.media}
        useFocalPoint={false}
      />
      <div className="site-container hero-content hero-grid">
        <div>
          {hero.eyebrow && <div className="eyebrow text-primary">{hero.eyebrow}</div>}
          <h1>
            <Lines text={hero.title} />
            {hero.titleAccent && <span className="text-primary">{hero.titleAccent}</span>}
          </h1>
          {hero.tagline && (
            <p className="hero-tagline">
              <Lines text={hero.tagline} />
            </p>
          )}
          {hero.lead && (
            <p className="hero-description">
              <Lines text={hero.lead} />
            </p>
          )}
          <Links className="hero-actions" links={hero.links} />
          {hero.locationLine && (
            <p className="hero-location">
              <MapPin size={14} /> {hero.locationLine}
            </p>
          )}
        </div>
        {form && (
          <div className="hero-form">
            {panel?.heading && <h2>{panel.heading}</h2>}
            {panel?.intro && <p>{panel.intro}</p>}
            <FormRenderer form={form} />
            {panel?.privacyNote && <p className="contact-privacy">{panel.privacyNote}</p>}
          </div>
        )}
      </div>
    </section>
  )
}

// Inner page hero from the Lovable design
const PageHero: React.FC<HeroProps> = async (hero) => {
  const aside = hero.asideType || 'none'
  const phone = aside === 'contact' ? mainPhone(await getSiteSettings()) : null
  const rows = hero.info || []

  let asideContent: React.ReactNode = null
  if (aside === 'stat' && hero.stat?.number) {
    asideContent = (
      <div className="detail-card text-center">
        <div className="experience-number">
          {hero.stat.number}
          {hero.stat.unit && <span className="text-5xl">{hero.stat.unit}</span>}
        </div>
        {hero.stat.caption && <p>{hero.stat.caption}</p>}
      </div>
    )
  } else if ((aside === 'info' || aside === 'contact') && (rows.length || phone)) {
    asideContent = (
      <div className="detail-card contact-hero-card">
        {rows.map((row, i) => (
          <React.Fragment key={row.id}>
            {row.kicker && (
              <div className={cn('contact-kicker', i > 0 && 'mt-6')}>{row.kicker}</div>
            )}
            {i === 0 && phone && (
              <a className="contact-phone" href={`tel:${phone.dial}`}>
                {phone.display}
              </a>
            )}
            {row.text && (
              <p className={cn(row.icon && 'flex items-start gap-2')}>
                {row.icon && (
                  <Icon className="text-primary mt-1 shrink-0" name={row.icon} size={16} />
                )}
                <span>
                  <Lines text={row.text} />
                </span>
              </p>
            )}
          </React.Fragment>
        ))}
      </div>
    )
  } else if (aside === 'image' && hero.asideImage) {
    asideContent = (
      <MediaImage
        className="page-image"
        priority
        resource={hero.asideImage}
        sizes="(min-width: 768px) 50vw, 100vw"
      />
    )
  }

  const copy = (
    <div>
      {hero.eyebrow && <div className="eyebrow text-primary">{hero.eyebrow}</div>}
      <h1 className="page-title">
        {hero.icon && <Icon className="service-icon" name={hero.icon} />}
        {hero.icon ? <span>{hero.title}</span> : <Lines text={hero.title} />}
      </h1>
      {hero.lead && <p className="page-lead">{hero.lead}</p>}
      {hero.secondLead && <p className="page-lead">{hero.secondLead}</p>}
      <Links
        className={cn('flex flex-wrap gap-4', aside === 'image' ? 'mt-6' : 'mt-8')}
        links={hero.links}
      />
    </div>
  )

  return (
    <section className="page-hero">
      <div
        className={cn(
          'site-container',
          asideContent &&
            cn(
              'grid items-center gap-10',
              aside === 'image' ? 'md:grid-cols-2' : 'md:grid-cols-[2fr_1fr]',
            ),
        )}
      >
        {copy}
        {asideContent}
      </div>
    </section>
  )
}

export const RenderHero: React.FC<HeroProps> = (props) => {
  if (props?.type === 'home') return <HomeHero {...props} />
  if (props?.type === 'page') return <PageHero {...props} />
  return null
}
