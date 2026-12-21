import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'
import { readFileSync } from 'fs'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)
import { redirects } from './redirects'
import { securityHeaders as securityHeadersFor } from './src/core/security'
import { siteSecurity } from './src/security.config'

// The image tool's version, for the WebApplication structured data (src/utilities/siteGraph.ts).
// Read here and inlined into the build through `env` below, so the standalone server needs no
// file at runtime. SCALIR_APP_VERSION overrides it for a build that has no apps/ folder.
const appVersion = (() => {
  if (process.env.SCALIR_APP_VERSION) return process.env.SCALIR_APP_VERSION
  const file = path.resolve(dirname, '../apps/image-optimiser/package.json')
  try {
    return JSON.parse(readFileSync(file, 'utf8')).version as string
  } catch {
    throw new Error(
      'The image tool version is unknown: build with ../apps/image-optimiser present, or set SCALIR_APP_VERSION.',
    )
  }
})()

const NEXT_PUBLIC_SERVER_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.__NEXT_PRIVATE_ORIGIN || 'http://localhost:3000'

// The core's security headers (src/core/security.ts), with this site's own (src/security.config.ts)
const securityHeaders = securityHeadersFor({
  dev: process.env.NODE_ENV !== 'production',
  ...siteSecurity,
})

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: { SCALIR_APP_VERSION: appVersion },
  // GitHub's build (Dockerfile → package): the server and only the packages it uses, in .next/standalone
  output: process.env.STANDALONE === 'true' ? 'standalone' : undefined,
  experimental: {
    // The proxy (src/proxy.ts) runs on every request, and Next keeps only this much of a request
    // body behind one (10MB by default): enough for the largest upload Payload takes
    // (payload.config.ts → upload)
    proxyClientMaxBodySize: '105mb',
  },
  // The Docker build sets SKIP_TYPECHECK: the type-check step needs more
  // memory than a small VPS has free alongside Postgres. Types are still
  // checked by a local `pnpm build` before pushing.
  typescript: { ignoreBuildErrors: process.env.SKIP_TYPECHECK === 'true' },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // The apps' embed bundles (public/apps/<id>/, scripts/apps-build.mjs). embed.js has a fixed
      // name, so browsers check it each time; the chunks, codecs and font under assets/ have
      // hashed names and never change
      {
        source: '/apps/:app/embed.js',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
      {
        source: '/apps/:app/assets/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ]
  },
  // Temporarily required on Windows until Next.js fixes Turbopack Sass resolution.
  // See: https://github.com/vercel/next.js/issues/86431
  sassOptions: {
    loadPaths: ['./node_modules/@payloadcms/ui/dist/scss/'],
  },
  images: {
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
    ],
    qualities: [60, 75, 100],
    // AVIF first (smaller), WebP for browsers without it
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      ...[NEXT_PUBLIC_SERVER_URL /* 'https://example.com' */].map((item) => {
        const url = new URL(item)

        return {
          hostname: url.hostname,
          protocol: url.protocol.replace(':', '') as 'http' | 'https',
        }
      }),
    ],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  reactStrictMode: true,
  redirects,
  turbopack: {
    root: path.resolve(dirname),
  },
}

const withPayloadConfig = withPayload(nextConfig, { devBundleServerPackages: false })

// withPayload sends Accept-CH / Critical-CH (Sec-CH-Prefers-Color-Scheme) on
// every URL so the admin can follow the system light/dark mode. Critical-CH
// makes Chrome throw away the first response and request the page again,
// a whole extra round trip before the page starts. The public site has one
// colour scheme, so those headers are kept for the admin only.
const payloadHeaders = withPayloadConfig.headers
export default {
  ...withPayloadConfig,
  headers: async () =>
    (payloadHeaders ? await payloadHeaders() : []).map((rule) =>
      rule.headers.some((h) => h.key === 'Critical-CH')
        ? { ...rule, source: '/admin/:path*' }
        : rule,
    ),
} satisfies NextConfig
