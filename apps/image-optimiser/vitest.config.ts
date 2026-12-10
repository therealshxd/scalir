import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  // svelte() compiles runes in `.svelte.ts` modules (the tool's session controller). Compiled for
  // the client, as the builds ship it: under the default server build `$effect` never runs and
  // `$derived` is not reactive in the same way, so a test could pass on code the browser runs
  // differently. The browser condition picks Svelte's client runtime for the same reason (the
  // node environment resolves through the ssr settings, so both are set).
  plugins: [svelte({ dynamicCompileOptions: () => ({ generate: 'client' }) })],
  resolve: { conditions: ['browser'] },
  ssr: { resolve: { conditions: ['browser'] } },
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // Browser tests run separately (test:e2e); `npm test` stays Node-only.
    exclude: ['test/e2e/**', '**/node_modules/**', '**/.git/**'],
  },
});
