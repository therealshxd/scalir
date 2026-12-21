import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import { samples } from './vite.config.embed';

// In dev (`npm run dev:app`, and `tauri dev` through it) the full app is served at `/`, as the
// build serves it (build:app renames app.html to index.html). Without this, `/` would be the old
// landing page's index.html.
const appAtRoot: Plugin = {
  name: 'scalir-app-at-root',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (req.url === '/' || req.url?.startsWith('/?') || req.url === '/index.html') {
        req.url = '/app.html' + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '');
      }
      next();
    });
  },
};

export default defineConfig({
  base: './',
  plugins: [
    appAtRoot,
    svelte(),
    samples(), // the sample photos, as samples/ (public/ no longer holds them)
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon-32.png', 'apple-touch-icon-180.png'],
      manifest: {
        name: 'Scalir — Bulk Image Optimiser',
        short_name: 'Scalir',
        description: 'Resize and compress images in your browser. Private, free, no uploads.',
        theme_color: '#0f1115',
        background_color: '#0f1115',
        display: 'standalone',
        start_url: './',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the app shell and small codecs (incl. the ~1.2 MB AVIF decoder),
        // but not the multi-MB AVIF *encoders* — fetched on demand and runtime-cached.
        // woff2: the tool's face, so the app looks the same offline.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,wasm,woff2}'],
        // The shell is precached so the app opens offline. The build's page is app.html, which
        // build:app renames to index.html afterwards, so the precache lists it as index.html (the
        // same bytes, so the revision stays right) and navigations fall back to it. The URLs are
        // relative to the worker, so this works at the root and under a sub-path. The huge AVIF
        // encoders are fetched on demand and runtime-cached instead.
        globIgnores: ['**/avif_enc*.wasm'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024, // the worker carries the HEIC decoder (about 2.3 MB)
        navigateFallback: 'index.html',
        manifestTransforms: [
          async (entries) => ({
            manifest: entries.map((e) => (e.url === 'app.html' ? { ...e, url: 'index.html' } : e)),
            warnings: [],
          }),
        ],
        runtimeCaching: [
          {
            urlPattern: /avif_enc.*\.wasm$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'scalir-avif-encoder',
              expiration: { maxEntries: 4 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  build: {
    outDir: 'dist-app',
    rollupOptions: {
      input: { index: 'app.html' },
    },
  },
});
