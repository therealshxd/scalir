// The desktop app's build settings: `tauri dev` runs the full app's dev server (app.html at `/`,
// see vite.config.app.ts), and the release build ships dist-app.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));

describe('tauri config', () => {
  const build = read('src-tauri/tauri.conf.json').build;
  const scripts = read('package.json').scripts as Record<string, string>;

  it('runs the full app in dev, on the port devUrl points at', () => {
    expect(build.beforeDevCommand).toBe('npm run dev:app');
    expect(scripts['dev:app']).toContain('--config vite.config.app.ts');
    expect(scripts['dev:app']).toContain('--strictPort');
    const port = /--port (\d+)/.exec(scripts['dev:app'])?.[1];
    expect(build.devUrl).toBe(`http://localhost:${port}`);
  });

  it('ships the full app build', () => {
    expect(build.frontendDist).toBe('../dist-app');
    expect(build.beforeBuildCommand).toBe('npm run build:app');
  });

  it('sets a strict CSP that still lets the Tauri IPC through', () => {
    const csp = read('src-tauri/tauri.conf.json').app.security.csp as string;
    expect(typeof csp).toBe('string');
    const d = Object.fromEntries(csp.split(';').map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).map(([k, ...v]) => [k, v]));
    expect(d['default-src']).toEqual(["'none'"]);
    expect(d['script-src']).toEqual(["'self'", "'wasm-unsafe-eval'"]);
    expect(d['connect-src']).toEqual(expect.arrayContaining(["'self'", 'ipc:', 'http://ipc.localhost']));
    expect(d['object-src']).toBeUndefined();
    expect(csp).not.toMatch(/'unsafe-eval'|\*/);
    expect(d['script-src']).not.toContain("'unsafe-inline'");
  });

  it('lets Tauri tighten scripts but not styles, which would block the tool\'s own stylesheet', () => {
    expect(read('src-tauri/tauri.conf.json').app.security.dangerousDisableAssetCspModification).toEqual(['style-src']);
  });

  it('builds betas with their own update feed and no MSI (MSI refuses a beta version)', () => {
    const beta = read('src-tauri/tauri.beta.conf.json');
    expect(beta.plugins.updater.endpoints).toEqual(['https://github.com/therealshxd/scalir/releases/download/beta-channel/latest.json']);
    expect(beta.bundle.targets).not.toContain('msi');
    expect(beta.bundle.targets).toContain('nsis');
    // The stable app keeps updating from the latest stable release.
    expect(read('src-tauri/tauri.conf.json').plugins.updater.endpoints).toEqual(['https://github.com/therealshxd/scalir/releases/latest/download/latest.json']);
  });

  it('lets the window close from the page, the one permission the unsaved-pages prompt needs', () => {
    // Listening for the close request makes the app close the window itself afterwards, and the
    // "Close anyway" button does the same, so both need the permission to destroy the window.
    const caps = read('src-tauri/capabilities/default.json');
    expect(caps.permissions).toEqual(expect.arrayContaining(['core:default', 'core:window:allow-destroy']));
  });
});
