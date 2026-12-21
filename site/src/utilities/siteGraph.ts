import { getServerSideURL } from '@/core/url'

type Graph = { '@context'?: string; '@graph': Record<string, unknown>[] }

/**
 * The site-wide structured data: the core's Organization and WebSite (`base`, from
 * organisationSchema) plus the WebApplication and SoftwareSourceCode, with today's values from the
 * old site's index.html. `softwareVersion` is the image tool's package version, inlined at build
 * time (next.config.ts → SCALIR_APP_VERSION), so it works in the standalone build too.
 */
export function siteGraph({
  softwareVersion,
  base,
}: {
  softwareVersion: string
  base?: Graph | null
}): Graph {
  const url = getServerSideURL()
  return {
    '@context': 'https://schema.org',
    '@graph': [
      ...(base?.['@graph'] ?? []),
      {
        '@type': 'WebApplication',
        '@id': `${url}/#app`,
        name: 'Scalir',
        url: `${url}/`,
        description:
          'Free bulk image compressor. Compress, resize and convert images entirely in your browser — JPG, PNG, WebP, AVIF, HEIC, GIF, TIFF and BMP. No uploads, completely private.',
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Any (web browser), Windows, Linux',
        browserRequirements: 'Requires a modern web browser',
        softwareVersion,
        featureList:
          'Bulk image compression, high-quality resizing, target-size compression, before/after preview, WebP and AVIF conversion, HEIC/TIFF/GIF/BMP input, offline PWA and desktop app',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        license: 'https://opensource.org/licenses/MIT',
        image: `${url}/og.png`,
        publisher: { '@id': `${url}/#organization` },
      },
      {
        '@type': 'SoftwareSourceCode',
        name: 'Scalir',
        codeRepository: 'https://github.com/therealshxd/scalir',
        programmingLanguage: ['TypeScript', 'Svelte', 'Rust'],
        license: 'https://opensource.org/licenses/MIT',
      },
    ],
  }
}
