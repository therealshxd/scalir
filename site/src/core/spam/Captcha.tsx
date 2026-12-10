'use client'

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

import { coreUi } from '@/core.ui'

import type { CaptchaAction, PublicCaptcha } from './captchaField'

type Turnstile = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}
type Grecaptcha = {
  ready: (cb: () => void) => void
  execute: (siteKey: string, options: { action: string }) => Promise<string>
}

declare global {
  interface Window {
    turnstile?: Turnstile
    grecaptcha?: Grecaptcha
  }
}

// Which check runs and its public key come from Site settings on the server at request time
// (./captcha.ts), so the Docker build never needs them
const Config = createContext<PublicCaptcha>(null)

export function CaptchaProvider({
  captcha,
  children,
}: {
  captcha: PublicCaptcha
  children: React.ReactNode
}) {
  return <Config.Provider value={captcha}>{children}</Config.Provider>
}

const scripts = new Map<string, Promise<void>>()

/** Adds a script once, the first time a form on the page asks for it. */
function loadScript(src: string) {
  let loading = scripts.get(src)
  if (!loading) {
    loading = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = src
      script.async = true
      script.onload = () => resolve()
      script.onerror = () => {
        scripts.delete(src)
        reject(new Error(`${src} did not load`))
      }
      document.head.appendChild(script)
    })
    scripts.set(src, loading)
  }
  return loading
}

const loadTurnstile = () =>
  loadScript('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit').then(
    () => window.turnstile!,
  )

const loadRecaptcha = (siteKey: string) =>
  loadScript(`https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`).then(
    () =>
      new Promise<Grecaptcha>((resolve) =>
        window.grecaptcha!.ready(() => resolve(window.grecaptcha!)),
      ),
  )

// How long a send waits for Turnstile, including a visitor ticking its box if it asks
const TOKEN_WAIT = 15_000

/**
 * The spam check for one form, Turnstile or reCAPTCHA v3, whichever Site settings has switched on.
 * Nothing loads until the visitor starts filling the form in (`prime`, on focus), so pages
 * nobody fills in never contact Cloudflare or Google. `getToken` gives the token for a send
 * (undefined when the check is off or can't be reached; the server then decides), and `reset`
 * gets Turnstile a fresh one after each send. `widget` is where Turnstile shows its box if it ever
 * needs a tick; `notice` is the line Google requires under a form with its badge hidden.
 */
export function useCaptcha(action: CaptchaAction) {
  const config = useContext(Config)
  const container = useRef<HTMLDivElement>(null)
  const widgetId = useRef<string | undefined>(undefined)
  const token = useRef<string | undefined>(undefined)
  const waiting = useRef<((token?: string) => void)[]>([])
  const primed = useRef(false)
  // Out of the layout (so it adds no gap) until Cloudflare asks for a tick
  const [interactive, setInteractive] = useState(false)

  const deliver = useCallback((value?: string) => {
    token.current = value
    waiting.current.splice(0).forEach((resolve) => resolve(value))
  }, [])

  const prime = useCallback(() => {
    if (!config || primed.current) return
    primed.current = true
    if (config.provider === 'recaptcha') {
      loadRecaptcha(config.siteKey).catch(() => undefined)
      return
    }
    loadTurnstile()
      .then((turnstile) => {
        if (!container.current) return
        widgetId.current = turnstile.render(container.current, {
          action,
          'after-interactive-callback': () => setInteractive(false),
          appearance: 'interaction-only',
          'before-interactive-callback': () => setInteractive(true),
          callback: (value: string) => deliver(value),
          'error-callback': () => deliver(undefined),
          'expired-callback': () => (token.current = undefined),
          'response-field': false,
          sitekey: config.siteKey,
          theme: coreUi.captchaTheme,
        })
      })
      .catch(() => deliver(undefined))
  }, [action, config, deliver])

  useEffect(
    () => () => {
      if (widgetId.current) window.turnstile?.remove(widgetId.current)
    },
    [],
  )

  const getToken = useCallback(async (): Promise<string | undefined> => {
    if (!config) return undefined
    prime()
    if (config.provider === 'recaptcha') {
      try {
        return await (await loadRecaptcha(config.siteKey)).execute(config.siteKey, { action })
      } catch {
        return undefined
      }
    }
    if (token.current) return token.current
    return new Promise((resolve) => {
      waiting.current.push(resolve)
      setTimeout(() => resolve(undefined), TOKEN_WAIT)
    })
  }, [action, config, prime])

  // A Turnstile token works once
  const reset = useCallback(() => {
    if (config?.provider !== 'turnstile' || !widgetId.current) return
    token.current = undefined
    window.turnstile?.reset(widgetId.current)
  }, [config])

  const widget =
    config?.provider === 'turnstile' ? (
      <div className={interactive ? undefined : 'absolute'} ref={container} />
    ) : null
  const notice = config?.provider === 'recaptcha' ? <RecaptchaNotice /> : null

  return { getToken, notice, prime, reset, widget }
}

/** Google requires this notice when its badge is hidden (it is: it covers the page corner). */
function RecaptchaNotice() {
  return (
    <p className={`text-xs ${coreUi.muted}`}>
      This form is protected by reCAPTCHA, and Google’s{' '}
      <a
        className={coreUi.link}
        href="https://policies.google.com/privacy"
        rel="noreferrer"
        target="_blank"
      >
        Privacy Policy
      </a>{' '}
      and{' '}
      <a
        className={coreUi.link}
        href="https://policies.google.com/terms"
        rel="noreferrer"
        target="_blank"
      >
        Terms of Service
      </a>{' '}
      apply.
    </p>
  )
}
