import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { initAnalytics, trackPageview, track, analyticsHosts } from '../src/lib/analytics';

// A tiny document and window: just what analytics.ts touches.
function setup(hostname: string, pathname = '/', search = '') {
  const scripts: Record<string, unknown>[] = [];
  const attrs = new Map<string, string>();
  const el = {
    defer: false, src: '',
    setAttribute: (k: string, v: string) => { attrs.set(k, v); },
    addEventListener: vi.fn(),
  };
  const doc = {
    querySelector: () => (scripts.length ? scripts[0] : null),
    createElement: () => el,
    head: { appendChild: (s: unknown) => { scripts.push(s as Record<string, unknown>); } },
  };
  vi.stubGlobal('window', {});
  vi.stubGlobal('document', doc);
  vi.stubGlobal('location', { hostname, pathname, search });
  return { scripts, attrs, el };
}

describe('analytics host gate', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists the hosted domains, including the full app', () => {
    expect(analyticsHosts().sort()).toEqual(['app.scalir.org', 'scalir.org', 'scalir.shad.digital']);
  });

  it('loads Umami on app.scalir.org with the full app website id and our own pageviews', () => {
    const { scripts, attrs, el } = setup('app.scalir.org');
    initAnalytics();
    expect(scripts).toHaveLength(1);
    expect(el.src).toBe('https://analytics.scalir.org/script.js');
    expect(attrs.get('data-website-id')).toBe('aea08042-861f-498a-96ae-ac405e652672');
    expect(attrs.get('data-auto-track')).toBe('false');
    expect(attrs.get('data-do-not-track')).toBe('true');
    expect(attrs.get('data-exclude-search')).toBe('true');
    expect(attrs.get('data-exclude-hash')).toBe('true');
    expect(el.addEventListener).toHaveBeenCalledWith('load', trackPageview);
  });

  it.each([
    'localhost', '127.0.0.1', 'tauri.localhost', 'scalir-app-staging.shad.digital',
    'staging.scalir.org', 'www.scalir.org', 'example.com', 'app.scalir.org.evil.test',
  ])('sends nothing on %s', (host) => {
    const { scripts } = setup(host);
    initAnalytics();
    expect(scripts).toHaveLength(0);
  });

  it('page views carry the path only: never the query (goal, format, handover)', () => {
    setup('app.scalir.org', '/', '?goal=email&format=jpeg&handover=1&from=https://x');
    let sent: Record<string, unknown> | undefined;
    (window as unknown as { umami: unknown }).umami = {
      track: (a: (p: Record<string, unknown>) => Record<string, unknown>) => { sent = a({ title: 'T' }); },
    };
    trackPageview();
    expect(sent).toEqual({ title: 'T', url: '/' });
  });

  it('events pass through and never throw when Umami is absent or fails', () => {
    setup('app.scalir.org');
    expect(() => track('download-zip')).not.toThrow();
    const fn = vi.fn(() => { throw new Error('boom'); });
    (window as unknown as { umami: unknown }).umami = { track: fn };
    expect(() => track('optimise', { images: 3 })).not.toThrow();
    expect(fn).toHaveBeenCalledWith('optimise', { images: 3 });
  });
});
