import type { SiteSecurity } from './core/security'

// What this site adds to the core's security headers (src/core/security.ts): every outside address
// its own pieces load from. Read by next.config.ts and by Site settings (the Umami address check).
// No path aliases here: next.config.ts loads this file before they exist.
export const siteSecurity: SiteSecurity = {
  // The coverage map (src/blocks/CoverageMap)
  frames: ['https://www.openstreetmap.org'],
  // The tool's codecs are WebAssembly (apps/image-optimiser/README.md → Content Security Policy);
  // 'unsafe-eval' is not needed. No Cross-Origin-Opener-Policy header anywhere: it would cut the
  // opener link the full app's file handover uses
  scripts: ["'wasm-unsafe-eval'"],
}
