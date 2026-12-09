// The embed bundle (npm run build:embed): what a scalir.org landing page loads from
// /apps/image-optimiser/embed.js and calls mount(el, options) on. One unhashed entry, embed.js,
// so the page can import a fixed URL; everything else (chunks, the worker, the WASM codecs, the
// font) is hashed under assets/, and the sample photos ship under samples/. CSS travels inside the
// JS (no stylesheet for the page to link). No PWA: the page around it owns the service worker.
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SAMPLES_DIR = fileURLToPath(new URL('./public/samples/', import.meta.url));

// Ships public/samples/* as samples/* in the bundle, and nothing else from public/ (the old
// site's favicons, robots.txt and sitemap don't belong under /apps/image-optimiser/).
function samples(): Plugin {
  return {
    name: 'scalir-embed-samples',
    apply: 'build',
    generateBundle() {
      for (const file of readdirSync(SAMPLES_DIR)) {
        this.emitFile({ type: 'asset', fileName: `samples/${file}`, source: readFileSync(SAMPLES_DIR + file) });
      }
    },
  };
}

export default defineConfig({
  base: process.env.EMBED_BASE ?? '/apps/image-optimiser/',
  publicDir: false,
  plugins: [svelte({ compilerOptions: { css: 'injected' } }), samples()],
  worker: { format: 'es' },
  build: {
    outDir: 'dist-embed',
    // No <link rel="modulepreload"> tags added to the host page for the lazy chunks.
    modulePreload: false,
    rollupOptions: {
      input: 'src/embed.ts',
      // Keep mount() exported: an app build would otherwise drop the entry's exports.
      preserveEntrySignatures: 'exports-only',
      output: {
        entryFileNames: 'embed.js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
