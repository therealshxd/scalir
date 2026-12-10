declare global {
  namespace NodeJS {
    interface ProcessEnv {
      PAYLOAD_SECRET: string
      DATABASE_URI: string
      PREVIEW_SECRET: string
      CRON_SECRET?: string
      COMING_SOON?: 'true' | 'false'
      NOINDEX?: 'true' | 'false'
      DISABLE_AUTO_MIGRATE?: 'true' | 'false'
      ALLOW_SEED?: 'true' | 'false'
      NEXT_PUBLIC_SERVER_URL: string
      VERCEL_PROJECT_PRODUCTION_URL: string
    }
  }
}

// If this file has no import/export statements (i.e. is a script)
// convert it into a module by adding an empty export statement.
export {}
