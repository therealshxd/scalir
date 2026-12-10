import localFont from 'next/font/local'

import { cn } from '../cn'

// The font library, self-hosted (the Google Fonts latin subset; every family under the SIL Open
// Font License 1.1, its OFL.txt beside it in ./fonts). Each sets a CSS variable (`fontVariable` in
// ./library.ts) on the element that carries `brandFontClasses`. None is preloaded: a font chosen in
// the admin can't be known when the site is built, and a browser downloads only the faces its page
// uses, so having all 13 declared costs a page nothing.
//
// next/font needs every path written out here, so adding a font means adding its files and a line
// below (and its entry in ./library.ts).

const barlowCondensed = localFont({
  src: [
    { path: './fonts/barlow-condensed/barlow-condensed-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/barlow-condensed/barlow-condensed-500.woff2', weight: '500', style: 'normal' },
    { path: './fonts/barlow-condensed/barlow-condensed-600.woff2', weight: '600', style: 'normal' },
    { path: './fonts/barlow-condensed/barlow-condensed-700.woff2', weight: '700', style: 'normal' },
    { path: './fonts/barlow-condensed/barlow-condensed-800.woff2', weight: '800', style: 'normal' },
  ],
  variable: '--font-brand-barlow-condensed',
  display: 'swap',
  preload: false,
  fallback: ['system-ui', 'sans-serif'],
})

const barlow = localFont({
  src: [
    { path: './fonts/barlow/barlow-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/barlow/barlow-500.woff2', weight: '500', style: 'normal' },
    { path: './fonts/barlow/barlow-600.woff2', weight: '600', style: 'normal' },
    { path: './fonts/barlow/barlow-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-brand-barlow',
  display: 'swap',
  preload: false,
  fallback: ['system-ui', 'sans-serif'],
})

const poppins = localFont({
  src: [
    { path: './fonts/poppins/poppins-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/poppins/poppins-500.woff2', weight: '500', style: 'normal' },
    { path: './fonts/poppins/poppins-600.woff2', weight: '600', style: 'normal' },
    { path: './fonts/poppins/poppins-700.woff2', weight: '700', style: 'normal' },
    { path: './fonts/poppins/poppins-800.woff2', weight: '800', style: 'normal' },
  ],
  variable: '--font-brand-poppins',
  display: 'swap',
  preload: false,
  fallback: ['system-ui', 'sans-serif'],
})

const inter = localFont({
  src: './fonts/inter/inter-100-900.woff2',
  weight: '100 900',
  variable: '--font-brand-inter',
  display: 'swap',
  preload: false,
  fallback: ['system-ui', 'sans-serif'],
})

const merriweather = localFont({
  src: './fonts/merriweather/merriweather-300-900.woff2',
  weight: '300 900',
  variable: '--font-brand-merriweather',
  display: 'swap',
  preload: false,
  fallback: ['Georgia', 'serif'],
})

const sourceSans3 = localFont({
  src: './fonts/source-sans-3/source-sans-3-200-900.woff2',
  weight: '200 900',
  variable: '--font-brand-source-sans-3',
  display: 'swap',
  preload: false,
  fallback: ['system-ui', 'sans-serif'],
})

const plusJakartaSans = localFont({
  src: './fonts/plus-jakarta-sans/plus-jakarta-sans-200-800.woff2',
  weight: '200 800',
  variable: '--font-brand-plus-jakarta-sans',
  display: 'swap',
  preload: false,
  fallback: ['system-ui', 'sans-serif'],
})

const fraunces = localFont({
  src: './fonts/fraunces/fraunces-100-900.woff2',
  weight: '100 900',
  variable: '--font-brand-fraunces',
  display: 'swap',
  preload: false,
  fallback: ['Georgia', 'serif'],
})

const archivoBlack = localFont({
  src: [
    { path: './fonts/archivo-black/archivo-black-400.woff2', weight: '400', style: 'normal' },
  ],
  variable: '--font-brand-archivo-black',
  display: 'swap',
  preload: false,
  fallback: ['system-ui', 'sans-serif'],
})

const archivo = localFont({
  src: './fonts/archivo/archivo-100-900.woff2',
  weight: '100 900',
  variable: '--font-brand-archivo',
  display: 'swap',
  preload: false,
  fallback: ['system-ui', 'sans-serif'],
})

const dmSerifDisplay = localFont({
  src: [
    { path: './fonts/dm-serif-display/dm-serif-display-400.woff2', weight: '400', style: 'normal' },
  ],
  variable: '--font-brand-dm-serif-display',
  display: 'swap',
  preload: false,
  fallback: ['Georgia', 'serif'],
})

const dmSans = localFont({
  src: './fonts/dm-sans/dm-sans-100-1000.woff2',
  weight: '100 1000',
  variable: '--font-brand-dm-sans',
  display: 'swap',
  preload: false,
  fallback: ['system-ui', 'sans-serif'],
})

const spaceGrotesk = localFont({
  src: './fonts/space-grotesk/space-grotesk-300-700.woff2',
  weight: '300 700',
  variable: '--font-brand-space-grotesk',
  display: 'swap',
  preload: false,
  fallback: ['system-ui', 'sans-serif'],
})

/** Every library font's variable, for the root element of a site (or page) that uses Brand. */
export const brandFontClasses = cn(
  barlowCondensed.variable, barlow.variable, poppins.variable, inter.variable, merriweather.variable, sourceSans3.variable, plusJakartaSans.variable, fraunces.variable, archivoBlack.variable, archivo.variable, dmSerifDisplay.variable, dmSans.variable, spaceGrotesk.variable,
)
