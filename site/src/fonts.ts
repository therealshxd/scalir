import localFont from 'next/font/local'

// Scalir's one typeface: Atkinson Hyperlegible Next, the variable file from design/fonts/
// (latin subset), self-hosted so visitors' browsers never contact Google. Headlines use weight
// 800, body 400. SIL Open Font License 1.1 (src/assets/fonts/atkinson-OFL.txt).
export const atkinson = localFont({
  src: './assets/fonts/atkinson-hyperlegible-next-latin-var.woff2',
  weight: '400 800',
  variable: '--font-atkinson',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
})
