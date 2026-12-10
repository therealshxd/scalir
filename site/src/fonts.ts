import localFont from 'next/font/local'

// The Lovable design's fonts: Manrope for body text, Sora for headings.
// These are the exact variable font files the design loads from Google Fonts
// (latin subset, Manrope v20, Sora v17), self-hosted so visitors' browsers
// never contact Google. next/font/google fetched a different build of Sora
// that set text about 4% wider than the design.
// Both fonts: SIL Open Font License 1.1.
export const manrope = localFont({
  src: './assets/fonts/manrope-latin-variable.woff2',
  weight: '400 700',
  variable: '--font-manrope',
  display: 'swap',
  fallback: ['sans-serif'],
})

export const sora = localFont({
  src: './assets/fonts/sora-latin-variable.woff2',
  weight: '400 800',
  variable: '--font-sora',
  display: 'swap',
  fallback: ['sans-serif'],
})
