// Site settings, llms.txt introduction. The Umami website id is public (it is in the page source of
// scalir.org). Staging runs with NOINDEX=true, which keeps analytics off there: the core's
// getAnalyticsConfig (src/core/analytics/config.ts) returns nothing while NOINDEX is on unless
// "Run analytics on staging too" is switched on, so `runOnStaging` stays false.
import { SITE_DESCRIPTION } from './site'

export const UMAMI = {
  websiteId: 'ef1fc97f-3c1a-439f-9a0f-adf3d815a501', // apps/image-optimiser/src/lib/analytics.ts, scalir.org
  scriptUrl: 'https://analytics.scalir.org/script.js',
}

export const siteSettings = (logo: number | string) => ({
  companyName: 'Scalir',
  legalName: 'Scalir',
  logo,
  seo: { defaults: { titleSuffix: '', description: SITE_DESCRIPTION } },
  analytics: {
    staging: { runOnStaging: false },
    umami: { enabled: true, ...UMAMI },
  },
})

export const llmsIntro = {
  introHeading: 'About',
  introduction:
    'Scalir is built for people who need to optimise many images at once without handing them to a cloud service. It runs the same WebAssembly codecs as Squoosh (MozJPEG, libwebp, libavif, libpng) locally, across all CPU cores. It also ships as an installable PWA at https://app.scalir.org/ and as native desktop apps for Windows and Linux, and can be self-hosted with Docker for unlimited internal use.',
  keyFactsHeading: 'Key facts',
  keyFacts: [
    'Free and open source (MIT license). No accounts, watermarks or paid tier.',
    '100% client-side: images are never uploaded; EXIF/GPS metadata is stripped on export.',
    'Input formats: JPG, PNG, WebP, AVIF, HEIC/HEIF, GIF, TIFF, BMP. Output: JPEG, PNG, WebP, AVIF (auto or forced).',
    'Bulk compression in parallel across CPU cores, high-quality Lanczos3 resizing, target-size compression, before/after preview with per-image quality, and smart output naming.',
    'Works offline after first load; self-hostable via Docker.',
  ].map((fact) => ({ fact })),
}
