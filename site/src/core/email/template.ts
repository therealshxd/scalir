// Every email the site sends is drawn by renderEmail from the Email global's Design tab
// (./EmailSettings.ts). No server code here, so the Live Preview draws with it too.

import { site } from '@/site.config'

export type Align = 'left' | 'center' | 'right'

export type EmailDesign = {
  /** Absolute URL of a PNG or JPG logo */
  logoUrl?: string | null
  logoWidth: number
  /** In the display type under the logo (or on its own); empty for none */
  title: string
  headerAlign: Align
  siteUrl: string
  /** Hex colours, from the brand colours in ./palette.ts */
  colours: {
    background: string
    panel: string
    text: string
    muted: string
    heading: string
    accent: string
    button: string
    buttonText: string
  }
  /** "{year}" becomes the current year */
  footerText: string
  footerAlign: Align
  socials: { label: string; url: string }[]
}

export const defaultTitle = site.email.title
export const defaultFooterText = site.email.footerText

export const escapeHTML = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

/** Plain text from an admin textarea as email paragraphs. */
export const textToHtml = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((para) => para.trim())
    .filter(Boolean)
    .map((para) => `<p>${escapeHTML(para).replace(/\n/g, '<br>')}</p>`)
    .join('')

// The nearest fonts to the site's own that email clients have (src/site.config.ts)
const { display: displayFont, body: bodyFont, displayUppercase } = site.email.fonts
const displayCase = displayUppercase ? 'text-transform:uppercase;' : ''
const displayCaseCss = displayUppercase ? ' text-transform: uppercase;' : ''

/*
 * Dark mode. Mail apps re-colour emails in dark mode, which would take the design off brand, so
 * every colour is locked three ways:
 * - Apple Mail, iOS Mail and Outlook for Mac, iOS and Android: the email says it supports dark
 *   mode (color-scheme meta and CSS), and a dark mode media query sets the same colours again.
 * - Outlook.com and the new Outlook for Windows: they rewrite colours and keep the originals in
 *   data-ogsc (text) and data-ogsb (background) attributes; rules keyed on those put ours back.
 * - Apps that ignore both (classic Outlook for Windows, Gmail's apps): each background is also a
 *   same-colour background image and a bgcolor attribute, which they leave alone.
 * Every coloured element carries an em-* class for these rules. Each rule set is its own <style>
 * block, because Gmail drops a whole block over one rule it doesn't accept.
 */
const fill = (hex: string) =>
  `background-color:${hex};background-image:linear-gradient(${hex},${hex})`

/** `amount` of colour b over colour a, as hex: the divider lines (no transparency in email). */
const mix = (a: string, b: string, amount: number) =>
  '#' +
  [1, 3, 5]
    .map((i) => {
      const from = parseInt(a.slice(i, i + 2), 16)
      const to = parseInt(b.slice(i, i + 2), 16)
      return Math.round(from + (to - from) * amount)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')

const dividerColour = (c: EmailDesign['colours']) => mix(c.panel, c.muted, 0.2)

/** How light a colour is as the eye weighs it, 0 (black) to 1 (white): WCAG's relative luminance. */
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/**
 * The title under the logo sits on the background, outside the panel, and a design has no colour
 * of its own for that. It takes the heading colour wherever that reads on the background (3:1,
 * large type), as every design did before this. Where it doesn't (a dark background round a white
 * panel whose headings are dark), it takes whichever of the panel's and the text's colours reads
 * best there.
 */
export const titleColour = (c: EmailDesign['colours']) =>
  contrast(c.heading, c.background) >= 3
    ? c.heading
    : [c.panel, c.text].reduce(
        (best, hex) => (contrast(hex, c.background) > contrast(best, c.background) ? hex : best),
        c.heading,
      )

const colourClasses = (c: EmailDesign['colours']) => ({
  text: {
    'em-text': c.text,
    'em-muted': c.muted,
    'em-heading': c.heading,
    'em-title': titleColour(c),
    'em-accent': c.accent,
    'em-button-text': c.buttonText,
  },
  fill: {
    'em-bg': c.background,
    'em-panel': c.panel,
    'em-button': c.button,
    'em-divider': dividerColour(c),
  },
})

function darkModeStyles(c: EmailDesign['colours']) {
  const { text, fill: fills } = colourClasses(c)
  // Text set inside the panel's rich text (links, headings) gets its colour from these too. They
  // come first, and each class also gets a `.em-body .class` form, so a class (the button text)
  // still wins over `.em-body a` where both match
  const textRules: [string[], string][] = [
    [['.em-body a'], c.accent],
    [['.em-body h1', '.em-body h2', '.em-body h3', '.em-body h4'], c.heading],
    ...Object.entries(text).map(([cls, hex]): [string[], string] => [
      [`.em-body .${cls}`, `.${cls}`],
      hex,
    ]),
  ]
  const fillRules = Object.entries(fills).map(([cls, hex]): [string[], string] => [
    [`.${cls}`],
    hex,
  ])
  const rule =
    (property: (hex: string) => string) =>
    (attribute?: string) =>
    ([selectors, hex]: [string[], string]) => {
      const list = attribute
        ? // Outlook.com puts the attribute on the element it re-coloured, or on one around it
          selectors.flatMap((sel) => [`[${attribute}] ${sel}`, `${sel}[${attribute}]`])
        : selectors
      return `${list.join(', ')} { ${property(hex)} }`
    }
  const textRule = rule((hex) => `color: ${hex} !important;`)
  const fillRule = rule(
    (hex) =>
      `background-color: ${hex} !important; background-image: linear-gradient(${hex}, ${hex}) !important;`,
  )

  return [
    `<style>
:root { color-scheme: light dark; supported-color-schemes: light dark; }
@media (prefers-color-scheme: dark) {
${[...textRules.map(textRule()), ...fillRules.map(fillRule())].join('\n')}
}
</style>`,
    `<style>
${[...textRules.map(textRule('data-ogsc')), ...fillRules.map(fillRule('data-ogsb'))].join('\n')}
</style>`,
  ].join('\n')
}

/** A link in the small print (the unsubscribe link), locked to the small print colour. */
export const footerLink = (design: EmailDesign, href: string, label: string) =>
  `<a class="em-muted" href="${escapeHTML(href)}" style="color:${design.colours.muted};text-decoration:underline">${escapeHTML(label)}</a>`

/** A pill button in the site's style, built as a table so every mail app keeps its colour. */
export const emailButton = (
  design: EmailDesign,
  href: string,
  label: string,
  { align, margin = '28px 0 8px' }: { align?: 'center'; margin?: string } = {},
) =>
  `<table role="presentation"${align ? ` align="${align}"` : ''} cellpadding="0" cellspacing="0" style="margin:${margin};border-collapse:separate"><tr><td class="em-button" bgcolor="${design.colours.button}" style="border-radius:999px;${fill(design.colours.button)}"><a class="em-button-text" href="${escapeHTML(href)}" style="display:inline-block;padding:14px 26px;border-radius:999px;color:${design.colours.buttonText};font-family:${bodyFont};font-size:13px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;text-decoration:none">${escapeHTML(label)}</a></td></tr></table>`

/** A dividing line, as a 1px row with a background so dark mode can't re-colour it. */
export const emailDivider = (design: EmailDesign, margin = '24px 0') => {
  const line = dividerColour(design.colours)
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:${margin};border-collapse:collapse"><tr><td class="em-divider" bgcolor="${line}" height="1" style="height:1px;line-height:1px;font-size:1px;${fill(line)}">&nbsp;</td></tr></table>`
}

/** A form's answers as label and value rows. */
export const answersTable = (design: EmailDesign, rows: [string, string][]) => {
  // Dividers are 1px rows with a background, not borders, so dark mode can't re-colour them
  const line = dividerColour(design.colours)
  const divider = `<tr><td class="em-divider" bgcolor="${line}" height="1" style="height:1px;line-height:1px;font-size:1px;${fill(line)}">&nbsp;</td></tr>`
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 0;border-collapse:collapse">${rows
    .map(
      ([label, value]) =>
        `${divider}<tr><td style="padding:12px 0;vertical-align:top"><p class="em-accent" style="margin:0 0 4px;color:${design.colours.accent};font-size:11px;letter-spacing:2px;text-transform:uppercase">${escapeHTML(label)}</p><p class="em-text" style="margin:0;color:${design.colours.text}">${escapeHTML(value).replace(/\n/g, '<br>')}</p></td></tr>`,
    )
    .join('')}</table>`
}

/**
 * The whole email: logo and title, a panel holding the message, then the footer line, socials,
 * the site link and any extra footer (the unsubscribe link). `preheader` is the preview line
 * inbox lists show after the subject.
 */
export function renderEmail(
  design: EmailDesign,
  {
    html,
    preheader,
    footer,
    footerNote,
  }: {
    html: string
    preheader?: string
    /** After the site link, e.g. an unsubscribe link */
    footer?: string
    /** Plain text above the footer line, e.g. why they're getting a newsletter */
    footerNote?: string
  },
) {
  const c = design.colours
  const host = (() => {
    try {
      return new URL(design.siteUrl).host
    } catch {
      return design.siteUrl
    }
  })()
  const logo = design.logoUrl
    ? `<img src="${escapeHTML(design.logoUrl)}" width="${design.logoWidth}" alt="${escapeHTML(design.title || defaultTitle || 'Logo')}" style="display:inline-block;width:${design.logoWidth}px;max-width:100%;height:auto;border:0">`
    : ''
  const title = design.title
    ? `<p class="em-title" style="margin:${logo ? '14px' : '0'} 0 0;font-family:${displayFont};font-size:30px;line-height:1;letter-spacing:1px;${displayCase}color:${titleColour(c)}">${escapeHTML(design.title)}</p>`
    : ''
  const header = logo || title ? `${logo}${title}` : ''
  const socials = design.socials
    .map((s) => footerLink(design, s.url, s.label))
    .join(' &nbsp;·&nbsp; ')
  const footerText = design.footerText.replace('{year}', String(new Date().getFullYear()))

  return `<!doctype html>
<html lang="${site.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<style>
.em-body p { margin: 0 0 16px; }
.em-body h1, .em-body h2, .em-body h3, .em-body h4 { margin: 0 0 16px; font-family: ${displayFont}; font-weight: normal; line-height: 1.05;${displayCaseCss} color: ${c.heading}; }
.em-body h1 { font-size: 40px; } .em-body h2 { font-size: 32px; } .em-body h3 { font-size: 26px; } .em-body h4 { font-size: 22px; }
.em-body a { color: ${c.accent}; }
.em-body > :last-child { margin-bottom: 0; }
@media (max-width: 520px) { .em-col { display: block !important; width: 100% !important; padding: 0 0 16px !important; } }
</style>
${darkModeStyles(c)}
</head>
<body class="em-bg" bgcolor="${c.background}" style="margin:0;padding:0;${fill(c.background)}">
${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHTML(preheader)}</div>` : ''}
<table class="em-bg" role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${c.background}" style="${fill(c.background)}">
<tr><td class="em-bg" align="center" bgcolor="${c.background}" style="padding:32px 16px;${fill(c.background)}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
${header ? `<tr><td align="${design.headerAlign}" style="padding:0 8px 24px;text-align:${design.headerAlign}">${header}</td></tr>` : ''}
<tr><td class="em-body em-panel em-text" bgcolor="${c.panel}" style="padding:32px 28px;border-radius:12px;${fill(c.panel)};color:${c.text};font-family:${bodyFont};font-size:16px;line-height:1.6">${html}</td></tr>
<tr><td class="em-muted" align="${design.footerAlign}" style="padding:24px 8px 0;text-align:${design.footerAlign};color:${c.muted};font-family:${bodyFont};font-size:13px;line-height:1.6">
${footerNote ? `<p class="em-muted" style="margin:0 0 10px;color:${c.muted}">${escapeHTML(footerNote)}</p>` : ''}
${socials ? `<p class="em-muted" style="margin:0 0 10px;color:${c.muted}">${socials}</p>` : ''}
<p class="em-muted" style="margin:0 0 10px;color:${c.muted}">${escapeHTML(footerText)}</p>
<p class="em-muted" style="margin:0;color:${c.muted}">${footerLink(design, design.siteUrl, host)}${footer ? ` &nbsp;·&nbsp; ${footer}` : ''}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
}

export type SampleEmail = 'notification' | 'confirmation' | 'welcome'

/** Made-up emails for the admin preview and the test email, built like the real ones. */
export function sampleEmail(design: EmailDesign, kind: SampleEmail) {
  const samples = site.email.samples
  if (kind === 'confirmation') {
    return renderEmail(design, {
      html: textToHtml(samples.confirmation),
      preheader: samples.confirmation.split('.')[0],
    })
  }
  if (kind === 'welcome') {
    return renderEmail(design, {
      footer: footerLink(design, design.siteUrl, 'Unsubscribe'),
      html: textToHtml(samples.welcome.text),
      preheader: samples.welcome.subject,
    })
  }
  const { form, rows } = samples.notification
  return renderEmail(design, {
    html:
      `<p>New from the ${escapeHTML(form)} form on the website:</p>` +
      answersTable(design, rows) +
      emailButton(design, `${design.siteUrl}/admin`, 'Open in the admin'),
    preheader: `${form}: ${rows[0]?.[1] ?? ''}`,
  })
}
