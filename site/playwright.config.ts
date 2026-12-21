import { defineConfig } from '@playwright/test'

// Browser tests (tests/e2e) against a running site: `pnpm build && pnpm start -p 3103` with a seeded
// local database (`pnpm payload run tests/e2e/seed.ts`), then `E2E_URL=http://localhost:3103 pnpm test:e2e`.
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.e2e.spec.ts',
  timeout: 90_000,
  workers: 1,
  reporter: 'list',
  use: { baseURL: process.env.E2E_URL || 'http://localhost:3103' },
})
