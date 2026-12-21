import { defineConfig } from 'vitest/config';

// Browser tests: Playwright's Chromium driven from vitest, against the built bundles. Run with
// `npm run test:e2e`, which builds them first. One file at a time: the servers use fixed ports.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/e2e/**/*.e2e.test.ts'],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
