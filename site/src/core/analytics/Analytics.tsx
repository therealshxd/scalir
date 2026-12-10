'use client'

import { Check, SlidersHorizontal, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Script from 'next/script'
import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import { coreUi } from '@/core.ui'

import { syncAttribution } from '../attribution/client'
import { cn } from '../cn'
import type { AnalyticsConfig } from './config'
import { CONSENT_COOKIE, CONSENT_MAX_AGE } from './consent'
import { track, trackCtaClick, trackPhoneTap, trackView, type TrackEvent } from './track'

/** Opens the cookie banner again (the footer's "Cookie settings" link). */
export const COOKIE_SETTINGS_EVENT = 'site:cookie-settings'

type Choice = { version: string; statistics: boolean; marketing: boolean; at: string }
const STORAGE_KEY = 'cookie-consent'

const CHOICE_CHANGED = 'site:consent-changed'

// The visitor's answer, kept in their browser (storing it needs no consent of its own) and
// mirrored in a cookie (./consent.ts) so the server knows it too. Read as an external store: on
// the server and while hydrating it is the cookie the server saw (`stored`), or unknown
// (undefined) where the site doesn't pass it, so the banner never flashes up for someone who has
// already answered
const subscribe = (onChange: () => void) => {
  window.addEventListener('storage', onChange)
  window.addEventListener(CHOICE_CHANGED, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(CHOICE_CHANGED, onChange)
  }
}
const readLocal = () => {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}
const readCookie = () => {
  const found = document.cookie.split('; ').find((c) => c.startsWith(`${CONSENT_COOKIE}=`))
  return found ? found.slice(CONSENT_COOKIE.length + 1) : null
}
const writeCookie = (value: string) => {
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(value)}; Max-Age=${CONSENT_MAX_AGE}; Path=/; SameSite=Lax${secure}`
}
const readStored = () => readLocal() ?? readCookie()

/** An answer about a different set of trackers counts as no answer, so they are asked again. */
function parseChoice(raw: string | null | undefined, version: string): Choice | null {
  try {
    // The cookie's copy is URL-encoded; the browser's own copy is plain JSON
    const text = raw?.startsWith('%') ? decodeURIComponent(raw) : raw
    const choice = JSON.parse(text ?? 'null') as Choice | null
    return choice?.version === version ? choice : null
  } catch {
    return null
  }
}

function saveChoice(choice: Choice) {
  const value = JSON.stringify(choice)
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // Private browsing: the cookie below still holds it for the visit
  }
  writeCookie(value)
  window.dispatchEvent(new Event(CHOICE_CHANGED))
}

// Cookies the trackers set, cleared when consent is taken back
const TRACKER_COOKIES = /^(_ga|_gid|_gcl|_fbp|_fbc|_ttp|_tt_)/

function clearTrackerCookies() {
  const host = location.hostname
  const domains = ['', host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`]
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0].trim()
    if (!TRACKER_COOKIES.test(name)) continue
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ''}`
    }
  }
}

const inline = (id: string, code: string) => {
  if (document.getElementById(id)) return
  const script = document.createElement('script')
  script.id = id
  script.text = code
  document.head.appendChild(script)
}

/** Google's tag (GA4 and Google Ads) in basic Consent Mode: nothing loads before consent. */
function loadGoogle(config: AnalyticsConfig, choice: Choice) {
  const ga4 = choice.statistics ? config.ga4?.measurementId : undefined
  const ads = choice.marketing ? config.googleAds?.conversionId : undefined
  const gtm = choice.statistics || choice.marketing ? config.gtm?.containerId : undefined
  if (!ga4 && !ads && !gtm) return
  inline(
    'site-gtag',
    `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;
gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
gtag('js',new Date());`,
  )
  // What the visitor chose, which Tag Manager's tags read too
  window.gtag?.('consent', 'update', {
    ad_personalization: choice.marketing ? 'granted' : 'denied',
    ad_storage: choice.marketing ? 'granted' : 'denied',
    ad_user_data: choice.marketing ? 'granted' : 'denied',
    analytics_storage: choice.statistics ? 'granted' : 'denied',
  })
  if (ga4) window.gtag?.('config', ga4)
  if (ads) {
    window.gtag?.('config', ads)
    window.__siteAds = config.googleAds
  }
  if ((ga4 || ads) && !document.getElementById('site-gtag-src')) {
    const script = document.createElement('script')
    script.id = 'site-gtag-src'
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4 ?? ads!)}`
    document.head.appendChild(script)
  }
  // Tag Manager's own snippet, after the consent above so its tags start with the visitor's choice
  if (gtm && !document.getElementById('site-gtm-src')) {
    window.__siteGtm = true
    window.dataLayer?.push({ 'gtm.start': Date.now(), event: 'gtm.js' })
    const script = document.createElement('script')
    script.id = 'site-gtm-src'
    script.async = true
    script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`
    document.head.appendChild(script)
  }
}

// Meta's and TikTok's own loader snippets, with the pixel ID put in
const loadMeta = (pixelId: string) =>
  inline(
    'site-meta',
    `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init',${JSON.stringify(pixelId)});fbq('track','PageView');`,
  )

const loadTikTok = (pixelId: string) =>
  inline(
    'site-tiktok',
    `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=document.createElement("script");n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};ttq.load(${JSON.stringify(pixelId)});ttq.page();}(window,document,'ttq');`,
  )

/**
 * Analytics from Site settings, plus the cookie banner (Cookie consent tab). Umami is cookieless
 * and loads straight away. Google Analytics, Google Ads, Tag Manager, Meta and TikTok load only once the
 * visitor has said yes to their kind of cookie (statistics or marketing), and taking that back
 * clears their cookies and reloads the page. With either kind accepted, the campaign tags the
 * visitor arrived with are kept for the visit (../attribution). Clicks on anything with
 * `data-track="event_name"` are sent as events (./track.ts), with any `data-track-*` attributes as
 * details, and so are taps on phone numbers on a site that lists `phone_click` and clicks on call
 * and contact links on one that lists `cta_click`. Pages in `analytics.viewContent` send Meta's and
 * TikTok's ViewContent.
 *
 * `stored`: the answer's cookie as the server saw it (`await storedConsent()`, null for none).
 * With it the banner is in the page as sent, so it doesn't wait for the scripts; without it the
 * banner appears once they have run.
 */
export function Analytics({ config, stored }: { config: AnalyticsConfig; stored?: string | null }) {
  const consent = config.consent
  const raw = useSyncExternalStore(subscribe, readStored, () => stored)
  const choice = useMemo(() => (consent ? parseChoice(raw, consent.version) : null), [consent, raw])
  // The footer link reopens the banner with the choices showing
  const [reopened, setReopened] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const open = !!consent && raw !== undefined && (!choice || reopened)
  const pathname = usePathname()
  const firstPage = useRef(true)

  // An answer saved before the cookie copy existed gets one, so the server knows it next time
  useEffect(() => {
    const local = readLocal()
    if (local && !readCookie()) writeCookie(local)
  }, [])

  // Load what the visitor agreed to
  useEffect(() => {
    if (!choice) return
    loadGoogle(config, choice)
    if (choice.marketing && config.meta) loadMeta(config.meta.pixelId)
    if (choice.marketing && config.tiktok) loadTikTok(config.tiktok.pixelId)
    window.__siteTikTokMatch = !!(choice.marketing && config.tiktok?.matchContacts)
  }, [choice, config])

  // Meta's and TikTok's ViewContent on the pages the site lists, once per page, and on the page
  // where marketing cookies were accepted
  const viewed = useRef<string | null>(null)
  useEffect(() => {
    if (!choice?.marketing || viewed.current === pathname) return
    viewed.current = pathname
    trackView()
  }, [choice?.marketing, pathname])

  // Campaign tags are kept for the visit only with consent (../attribution/client.ts), checked on
  // every page; with no valid answer (none yet, no, or asked again) any kept before are forgotten
  useEffect(() => {
    if (raw === undefined) return // the answer isn't read yet
    syncAttribution(Boolean(choice?.statistics || choice?.marketing))
  }, [choice, pathname, raw])

  // Meta and TikTok count page views themselves only on the first load; GA4 and Umami follow
  // the address on their own
  useEffect(() => {
    if (firstPage.current) {
      firstPage.current = false
      return
    }
    window.fbq?.('track', 'PageView')
    window.ttq?.page()
  }, [pathname])

  // "Cookie settings" in the footer
  useEffect(() => {
    const reopen = () => {
      setChoosing(true)
      setReopened(true)
    }
    window.addEventListener(COOKIE_SETTINGS_EVENT, reopen)
    return () => window.removeEventListener(COOKIE_SETTINGS_EVENT, reopen)
  }, [])

  // Phone numbers, and anything marked data-track="event_name" data-track-*="…"
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      trackPhoneTap(e.target as Element | null)
      trackCtaClick(e.target as Element | null)
      const el = (e.target as Element | null)?.closest<HTMLElement>('[data-track]')
      if (!el) return
      const { track: name, ...rest } = el.dataset
      const data = Object.fromEntries(
        Object.entries(rest)
          .filter(([key]) => key.startsWith('track'))
          .map(([key, value]) => [key.slice(5).toLowerCase(), value ?? '']),
      )
      track(name as TrackEvent, data)
    }
    document.addEventListener('click', onClick, { capture: true })
    return () => document.removeEventListener('click', onClick, { capture: true })
  }, [])

  const decide = useCallback(
    (statistics: boolean, marketing: boolean) => {
      if (!consent) return
      const previous = choice
      const next: Choice = {
        at: new Date().toISOString(),
        marketing,
        statistics,
        version: consent.version,
      }
      saveChoice(next)
      setReopened(false)
      setChoosing(false)
      // Scripts can't be unloaded: taking consent back clears their cookies and starts afresh
      if ((previous?.statistics && !statistics) || (previous?.marketing && !marketing)) {
        clearTrackerCookies()
        location.reload()
      }
    },
    [choice, consent],
  )

  return (
    <>
      {config.umami && (
        <Script
          data-website-id={config.umami.websiteId}
          // Not "umami": an element id becomes a global of the same name, hiding window.umami
          id="umami-script"
          src={config.umami.scriptUrl}
          strategy="afterInteractive"
        />
      )}
      {consent && open && (
        <CookieBanner
          choice={choice}
          choosing={choosing}
          consent={consent}
          onChoose={() => setChoosing(true)}
          onDecide={decide}
        />
      )}
    </>
  )
}

function CookieBanner({
  consent,
  choice,
  choosing,
  onChoose,
  onDecide,
}: {
  consent: NonNullable<AnalyticsConfig['consent']>
  choice: Choice | null
  choosing: boolean
  onChoose: () => void
  onDecide: (statistics: boolean, marketing: boolean) => void
}) {
  const id = useId()
  const w = consent.wording
  const [statistics, setStatistics] = useState(choice?.statistics ?? false)
  const [marketing, setMarketing] = useState(choice?.marketing ?? false)
  const categories = [
    { checked: true, disabled: true, key: 'necessary', set: () => {}, text: w.necessary },
    ...(consent.statistics
      ? [
          {
            checked: statistics,
            disabled: false,
            key: 'statistics',
            set: setStatistics,
            text: w.statistics,
          },
        ]
      : []),
    ...(consent.marketing
      ? [
          {
            checked: marketing,
            disabled: false,
            key: 'marketing',
            set: setMarketing,
            text: w.marketing,
          },
        ]
      : []),
  ]

  // On a phone, until the options are opened, the banner is one small row: the words, then the
  // three choices as icons (a tick, a cross, sliders). Their wording stays as each button's name
  // for screen readers, and the full banner returns with the options
  const compact = !choosing
  const iconButton = compact ? 'max-sm:size-11 max-sm:shrink-0 max-sm:gap-0 max-sm:p-0' : ''
  const iconOnly = compact ? 'sm:hidden' : 'hidden'
  const words = compact ? 'max-sm:sr-only' : ''

  return (
    <div
      aria-labelledby={`${id}-heading`}
      className={cn(
        'fixed inset-x-4 bottom-4 z-[90] max-h-[calc(100svh-2rem)] overflow-y-auto p-6 shadow-2xl sm:left-auto sm:max-w-md',
        compact &&
          'max-sm:inset-x-3 max-sm:bottom-3 max-sm:flex max-sm:items-center max-sm:gap-3 max-sm:p-3',
        coreUi.banner,
      )}
      role="dialog"
    >
      <h2 className={cn(coreUi.bannerHeading, words)} id={`${id}-heading`}>
        {w.heading}
      </h2>
      <p
        className={cn(
          'mt-3 text-sm',
          compact && 'max-sm:mt-0 max-sm:min-w-0 max-sm:flex-1 max-sm:text-xs',
          coreUi.muted,
        )}
      >
        {w.text}{' '}
        <Link className={coreUi.link} href={consent.policyHref}>
          {w.policy}
        </Link>
      </p>

      {choosing && (
        <ul className="mt-5 space-y-4">
          {categories.map((c) => (
            <li key={c.key}>
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input
                  checked={c.checked}
                  className={cn('mt-0.5 shrink-0 disabled:cursor-not-allowed', coreUi.checkbox)}
                  disabled={c.disabled}
                  onChange={(e) => c.set(e.target.checked)}
                  type="checkbox"
                />
                <span>
                  <span className="font-bold">{c.text[0]}</span>
                  {c.text[1] && <span className={cn('block', coreUi.muted)}>{c.text[1]}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}

      {/* Accept and reject carry the same weight, as the ICO expects */}
      <div
        className={cn(
          'mt-5 flex flex-wrap gap-3',
          compact && 'max-sm:mt-0 max-sm:shrink-0 max-sm:flex-nowrap max-sm:gap-2',
        )}
      >
        <button
          className={cn(coreUi.button, iconButton)}
          onClick={() => onDecide(consent.statistics, consent.marketing)}
          title={w.accept}
          type="button"
        >
          <Check aria-hidden className={cn('size-5', iconOnly)} />
          <span className={words}>{w.accept}</span>
        </button>
        <button
          className={cn(coreUi.button, iconButton)}
          onClick={() => onDecide(false, false)}
          title={w.reject}
          type="button"
        >
          <X aria-hidden className={cn('size-5', iconOnly)} />
          <span className={words}>{w.reject}</span>
        </button>
        <button
          className={cn(coreUi.buttonSecondary, iconButton)}
          onClick={() => (choosing ? onDecide(statistics, marketing) : onChoose())}
          title={choosing ? w.save : w.choose}
          type="button"
        >
          <SlidersHorizontal aria-hidden className={cn('size-5', iconOnly)} />
          <span className={words}>{choosing ? w.save : w.choose}</span>
        </button>
      </div>
    </div>
  )
}

/** The footer's "Cookie settings" link, shown while a tracker needs consent. */
export function CookieSettingsLink({ label, className }: { label: string; className?: string }) {
  return (
    <button
      className={className}
      onClick={() => window.dispatchEvent(new Event(COOKIE_SETTINGS_EVENT))}
      type="button"
    >
      {label}
    </button>
  )
}
