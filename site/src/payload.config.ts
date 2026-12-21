import { postgresAdapter } from '@payloadcms/db-postgres'
import sharp from 'sharp'
import path from 'path'
import { buildConfig, PayloadRequest } from 'payload'
import { fileURLToPath } from 'url'

import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { FAQs, FAQTopics } from './collections/FAQs'
import { RoadmapItems } from './collections/RoadmapItems'
import { Users } from './collections/Users'
import { migrations } from './migrations'
import { ComingSoon } from './ComingSoon/config'
import { Footer } from './Footer/config'
import { Header } from './Header/config'
import { LlmsIntro } from './LlmsIntro/config'
import { NotFound } from './NotFound/config'
import { plugins } from './plugins'
import { SiteSettings } from './SiteSettings/config'
import { defaultLexical } from '@/fields/defaultLexical'
import { isAdmin } from '@/core/access'
import { Subscribers } from '@/core/mailing-list/Subscribers'
import { siteEmailAdapter } from '@/core/email/adapter'
import { EmailSettings } from '@/core/email/EmailSettings'
import { getServerSideURL } from '@/core/url'
import { site } from '@/site.config'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    components: {
      beforeDashboard: ['@/components/BeforeDashboard'],
    },
    meta: {
      titleSuffix: ` | ${site.name} admin`,
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
    user: Users.slug,
    livePreview: {
      breakpoints: [
        {
          label: 'Mobile',
          name: 'mobile',
          width: 375,
          height: 667,
        },
        {
          label: 'Tablet',
          name: 'tablet',
          width: 768,
          height: 1024,
        },
        {
          label: 'Desktop',
          name: 'desktop',
          width: 1440,
          height: 900,
        },
      ],
    },
  },
  // This config helps us configure global or default features that the other editors can inherit
  editor: defaultLexical,
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URI || '',
    },
    // Schema changes always go through a committed migration (CLAUDE.md), so never push in dev.
    push: false,
    // Production applies pending migrations when the server starts
    // (src/instrumentation.ts boots Payload at startup), so a push-to-deploy
    // needs no manual `payload migrate`. DISABLE_AUTO_MIGRATE=true opts out.
    // After changing collections, globals or blocks run
    // `pnpm migrate:create <name>` and commit the result.
    prodMigrations: process.env.DISABLE_AUTO_MIGRATE === 'true' ? undefined : migrations,
  }),
  // Subscribers stay (empty, unused): the core's mailing-list and newsletter code needs the
  // collection to type-check. The mailing list itself is off (no sign-up form anywhere)
  collections: [Pages, FAQs, FAQTopics, RoadmapItems, Media, Subscribers, Users],
  cors: [getServerSideURL()].filter(Boolean),
  // Nothing uses GraphQL (the admin and the site use REST and the Local API): off, so there's one
  // API to secure (a GraphQL request can run several operations on one request: LESSONS)
  graphQL: { disable: true },
  // Payload refuses files over 20MB and requests over 50MB unless told otherwise: room for a short
  // phone video (next.config.ts lets the proxy pass bodies that big too)
  upload: { limits: { fileSize: 100 * 1024 * 1024 }, requestSizeLimit: 105 * 1024 * 1024 },
  // Resend or SMTP, as the Email global says (src/core/email/adapter.ts)
  email: siteEmailAdapter,
  globals: [
    SiteSettings,
    EmailSettings,
    ComingSoon,
    Header,
    Footer,
    NotFound,
    LlmsIntro,
  ],
  plugins,
  secret: process.env.PAYLOAD_SECRET,
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  jobs: {
    access: {
      run: ({ req }: { req: PayloadRequest }): boolean => {
        // Allow logged-in admins to execute this endpoint (default)
        if (isAdmin(req.user)) return true

        const secret = process.env.CRON_SECRET
        if (!secret) return false

        // If there is no logged in user, then check
        // for the Vercel Cron secret to be present as an
        // Authorization header:
        const authHeader = req.headers.get('authorization')
        return authHeader === `Bearer ${secret}`
      },
    },
    tasks: [],
    // Runs scheduled tasks on the server. The crons start only where Payload
    // boots with `cron: true` (src/instrumentation.ts), not in seeds or builds.
    autoRun: [{ cron: '*/10 * * * *', queue: 'nightly' }],
    deleteJobOnComplete: true,
  },
})
