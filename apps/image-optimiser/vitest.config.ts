import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  // svelte() compiles runes in `.svelte.ts` modules (the tool's session controller).
  plugins: [svelte()],
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // Browser tests run separately (test:e2e); `npm test` stays Node-only.
    exclude: ['test/e2e/**', '**/node_modules/**', '**/.git/**'],
  },
});
