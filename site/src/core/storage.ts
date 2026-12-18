import { s3Storage } from '@payloadcms/storage-s3'
import type { Plugin } from 'payload'

import { site } from '@/site.config'

import type { SiteConfig } from './site'

import { hasModule } from './modules'

// Where uploads live, chosen per site in src/site.config.ts → storage:
//
// - 'disk' (the default): in public/media (and private/cvs with careers) on the server, which
//   each Dokploy app mounts as a volume.
// - 's3': an S3-compatible bucket (Garage on the VPS, Cloudflare R2, AWS), from the S3_*
//   environment variables (.env.example). Files are still served through Payload, so its access
//   control keeps CVs private and the bucket itself can stay private.
//
// The plugin is always set up, only switched on for 's3', with its fields inserted either way, so a
// site's database is the same whichever it uses and can move to a bucket without a migration.

const flag = (value: string | undefined) => value?.trim().toLowerCase() === 'true'

const REQUIRED = ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const

/**
 * The S3 variables a site with `storage: 's3'` is missing, checked when the server starts
 * (src/instrumentation.ts), not in the config: the Docker build has no secrets. Without the check
 * the site would start, pass its health check and then fail every upload.
 */
export const missingStorageSettings = () =>
  (site.storage as SiteConfig['storage']) === 's3'
    ? REQUIRED.filter((name) => !process.env[name]?.trim())
    : []

export const storagePlugins = (): Plugin[] => [
  s3Storage({
    alwaysInsertFields: true,
    bucket: process.env.S3_BUCKET || '',
    collections: {
      // In media/ unless the site's bucket keeps them at its root (site.mediaPrefix: '')
      media: { prefix: (site as SiteConfig).mediaPrefix ?? 'media' },
      // CVs are personal data: a prefix of their own, served only to full admins
      ...(hasModule('careers') ? { cvs: { prefix: 'cvs' } } : {}),
    },
    config: {
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
      },
      endpoint: process.env.S3_ENDPOINT || undefined,
      // Garage and MinIO want path-style addresses (https://host/bucket/key)
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE
        ? flag(process.env.S3_FORCE_PATH_STYLE)
        : true,
      region: process.env.S3_REGION || 'garage',
    },
    enabled: (site.storage as SiteConfig['storage']) === 's3',
  }),
]
