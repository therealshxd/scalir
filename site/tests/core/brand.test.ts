// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { cleanHex, contrast, contrastProblems, deriveColours, mix } from '@/core/brand/colour'
import { brandCss, brandVariables, hasBrand } from '@/core/brand/css'
import { FONT_KEYS, PAIRINGS, TEXTURES } from '@/core/brand/library'
import { textureImage } from '@/core/brand/textures'

const roofer = { primary: '#c2410c', accent: '#1e3a5f', dark: '#1c1917', light: '#ffffff' }

describe('brand colours', () => {
  it('accepts 6-digit hex only', () => {
    expect(cleanHex(' #C2410C ')).toBe('#c2410c')
    for (const bad of ['#fff', 'red', '#c2410c;}', 'url(x)', '#c2410cff', null, 7]) {
      expect(cleanHex(bad)).toBeNull()
    }
  })

  it('works out the contrast ratio the way WCAG does', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })

  it('mixes in OKLab, from one colour to the other', () => {
    expect(mix('#c2410c', '#ffffff', 0)).toBe('#c2410c')
    expect(mix('#c2410c', '#ffffff', 1)).toBe('#ffffff')
  })

  it('needs Primary, Dark and Light before it draws anything', () => {
    expect(deriveColours({ primary: '#c2410c', dark: '#1c1917' })).toBeNull()
    expect(deriveColours(roofer)?.accent).toBe('#1e3a5f')
    expect(deriveColours({ ...roofer, accent: null })?.accent).toBe('#c2410c')
  })

  it('swaps the page colours for a dark page background', () => {
    const c = deriveColours({ ...roofer, pageBackground: 'dark' })!
    expect(c.background).toBe('#1c1917')
    expect(c.foreground).toBe('#ffffff')
  })

  it('picks button text that reads on Primary', () => {
    expect(deriveColours(roofer)!.primaryForeground).toBe('#ffffff')
    expect(deriveColours({ ...roofer, primary: '#facc15' })!.primaryForeground).toBe('#1c1917')
  })

  it('darkens a light Primary for links until they pass AA', () => {
    const c = deriveColours({ ...roofer, primary: '#facc15' })!
    expect(contrast(c.primaryText, c.background)).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps coloured text readable on a tinted section as well as the page', () => {
    // A grey accent that just passes on white missed AA by a hair on the tint (shad.agency Phase 7)
    for (const accent of ['#6b7280', '#737373', '#0e7490', '#c2410c']) {
      const c = deriveColours({ ...roofer, accent })!
      for (const text of [c.accentText, c.primaryText]) {
        expect(contrast(text, c.background)).toBeGreaterThanOrEqual(4.5)
        expect(contrast(text, c.secondary)).toBeGreaterThanOrEqual(4.5)
      }
    }
    // A colour that already passes on both is left exactly as chosen
    expect(deriveColours({ ...roofer, accent: '#1e3a5f' })!.accentText).toBe('#1e3a5f')
  })

  it('keeps secondary text readable with a softer dark colour', () => {
    const c = deriveColours({ primary: '#0f766e', dark: '#134e4a', light: '#fffbf7' })!
    expect(contrast(c.muted, c.background)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(c.muted, c.secondary)).toBeGreaterThanOrEqual(4.5)
    expect(c.muted).not.toBe(c.foreground)
  })

  it('never rounds a failing pair up to a pass', () => {
    const [problem] = contrastProblems({ ...roofer, accent: '#db2777', light: '#fffbf7' })
    expect(problem).toBe('Text on Accent is 4.4 to 1; it needs 4.5 to 1 to be easy to read.')
  })

  it('passes a sound palette and names the pair that fails', () => {
    expect(contrastProblems(roofer)).toEqual([])
    const grey = contrastProblems({ ...roofer, dark: '#9ca3af' })
    expect(grey[0]).toMatch(/^Text on the page background .* needs 4.5 to 1/)
  })
})

describe('brand CSS', () => {
  it('writes nothing until the brand has its colours', () => {
    expect(brandCss({ colours: { primary: '#c2410c' } })).toBe('')
    expect(hasBrand({ colours: roofer })).toBe(true)
  })

  it('writes the variables, with the fonts from the library', () => {
    const vars = brandVariables({
      colours: roofer,
      fonts: { heading: 'barlow-condensed', body: 'barlow', headingWeight: '800', headingCase: 'uppercase' },
      shape: { corners: 'sharp', buttons: 'pill' },
    })!
    expect(vars['--brand-primary']).toBe('#c2410c')
    expect(vars['--brand-font-display']).toBe('var(--font-brand-barlow-condensed), system-ui, sans-serif')
    expect(vars['--brand-heading-weight']).toBe('800')
    expect(vars['--brand-heading-case']).toBe('uppercase')
    expect(vars['--brand-radius']).toBe('0px')
    expect(vars['--brand-button-radius']).toBe('999px')
  })

  it('never lets anything unchecked into the CSS', () => {
    const css = brandCss({
      colours: { ...roofer, accent: 'red;}body{display:none' },
      fonts: { heading: 'x);}</style><script>', headingWeight: '1;}' },
      shape: { corners: '}', buttons: '</style>' },
      texture: { pattern: '__proto__', strength: 9 },
      photos: 'url(javascript:x)',
    })
    expect(css).not.toMatch(/<|display:none|javascript|__proto__/)
    expect(css).toContain('--brand-accent:#c2410c')
    expect(css).toContain('--brand-heading-weight:700')
  })

  it('scopes the rule to a selector', () => {
    expect(brandCss({ colours: roofer }, '.preview')).toMatch(/^\.preview\{--brand-background:#ffffff;/)
  })
})

describe('textures', () => {
  it('draws each pattern in the colour, capped at 0.2', () => {
    for (const pattern of TEXTURES.filter((t) => t !== 'none')) {
      const image = textureImage(pattern, '#1e3a5f', 0.5)
      expect(image).toMatch(/^url\("data:image\/svg\+xml,/)
      expect(decodeURIComponent(image)).toContain("='#1e3a5f'")
      expect(decodeURIComponent(image)).toContain("opacity='0.200'")
    }
  })

  it('is none for no pattern, no strength or a bad colour', () => {
    expect(textureImage('none', '#1e3a5f', 0.1)).toBe('none')
    expect(textureImage('dots', '#1e3a5f', 0)).toBe('none')
    expect(textureImage('dots', 'red', 0.1)).toBe('none')
    expect(textureImage('nope', '#1e3a5f', 0.1)).toBe('none')
  })
})

describe('font library', () => {
  it('has the 13 fonts and every pairing uses them', () => {
    expect(FONT_KEYS).toHaveLength(13)
    expect(PAIRINGS).toHaveLength(8)
    for (const p of PAIRINGS) {
      expect(FONT_KEYS).toContain(p.heading)
      expect(FONT_KEYS).toContain(p.body)
    }
  })
})

describe('Google fonts (self-hosted on demand)', async () => {
  const { googleFont, googleFontFaces } = await import('@/core/brand/googleFonts')
  const { fontRequest, latinWoff2 } = await import('@/core/brand/fetchFont')
  const { isFontKey, fontStack } = await import('@/core/brand/library')

  it('takes any family in the stored catalogue, by key', () => {
    expect(googleFont('montserrat')?.family).toBe('Montserrat')
    expect(isFontKey('lexend')).toBe(true)
    expect(isFontKey('barlow')).toBe(true)
    expect(isFontKey('comic-sans-ms')).toBe(false)
    expect(fontStack('pt-serif')).toBe("'PT Serif', Georgia, serif")
  })

  it('writes @font-face rules that point at this site, never Google', () => {
    const css = brandCss({ colours: roofer, fonts: { heading: 'montserrat', body: 'pt-serif' } })
    expect(css).toContain("@font-face{font-family:'Montserrat';font-style:normal;font-weight:100 900;font-display:swap;src:url(/next/fonts/montserrat/var.woff2)")
    expect(css).toContain('url(/next/fonts/pt-serif/400.woff2)')
    expect(css).toContain('url(/next/fonts/pt-serif/700.woff2)')
    expect(css).not.toMatch(/googleapis|gstatic/)
    // A library font (Barlow) is self-hosted already: no Google faces for it
    expect(brandCss({ colours: roofer, fonts: { heading: 'barlow', body: 'inter' } })).not.toContain('@font-face')
    expect(googleFontFaces('nope')).toBe('')
  })

  it('serves only catalogue families, in their own weights', () => {
    expect(fontRequest('montserrat', 'var.woff2')?.weight).toBeNull()
    expect(fontRequest('pt-serif', '700.woff2')?.weight).toBe(700)
    for (const [key, file] of [['pt-serif', '500.woff2'], ['montserrat', '400.woff2'], ['nope', 'var.woff2'], ['montserrat', '../x.woff2'], ['montserrat', 'var.css']]) {
      expect(fontRequest(key!, file!)).toBeNull()
    }
  })

  it('knows a whole woff2 from a cut-off one', async () => {
    const { isWoff2 } = await import('@/core/brand/fetchFont')
    const whole = Buffer.alloc(64)
    whole.write('wOF2', 0)
    whole.writeUInt32BE(64, 8)
    expect(isWoff2(whole)).toBe(true)
    expect(isWoff2(whole.subarray(0, 50))).toBe(false)
    expect(isWoff2(Buffer.from('<html>not a font</html>'.padEnd(64)))).toBe(false)
  })

  it('finds the latin file in Google’s CSS, and only on Google’s font host', () => {
    const css = `/* latin-ext */\n@font-face { src: url(https://fonts.gstatic.com/s/x/ext.woff2) format('woff2'); }\n/* latin */\n@font-face { font-family: 'X'; src: url(https://fonts.gstatic.com/s/x/latin.woff2) format('woff2'); }`
    expect(latinWoff2(css)).toBe('https://fonts.gstatic.com/s/x/latin.woff2')
    expect(latinWoff2('/* latin */\n@font-face { src: url(https://evil.test/x.woff2) }')).toBeNull()
  })
})
