// The embed bundle (npm run build:embed): what a scalir.org landing page loads from
// /apps/image-optimiser/embed.js and calls mount(el, options) on. One unhashed entry, embed.js,
// so the page can import a fixed URL; everything else (chunks, the worker, the WASM codecs, the
// font) is hashed under assets/, and the sample photos ship under samples/. CSS travels inside the
// JS (no stylesheet for the page to link). No PWA: the page around it owns the service worker.
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SAMPLES } from './src/tool/samples';

const SAMPLES_DIR = fileURLToPath(new URL('./samples/', import.meta.url));

const SAMPLE_TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', heic: 'image/heic' };

/**
 * The sample photos (samples/, outside public/, so the full app's own files are kept apart from them). A build
 * emits each one as samples/<file>; a dev server answers <base>samples/<file> (`npm run dev:embed`
 * for embed-dev.html, `npm run dev:app`). The embed and the full app builds use it.
 */
export function samples(): Plugin {
  return {
    name: 'scalir-samples',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0];
        const file = SAMPLES.find((s) => path.endsWith(`/samples/${s.file}`))?.file;
        if (!file) return next();
        res.setHeader('Content-Type', SAMPLE_TYPES[file.split('.').pop()!] ?? 'application/octet-stream');
        res.end(readFileSync(SAMPLES_DIR + file));
      });
    },
    generateBundle() {
      for (const { file } of SAMPLES) {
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
