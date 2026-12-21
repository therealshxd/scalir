// The shipped licences file matches the dependencies: run `npm run licences` after changing them.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error: a plain .mjs script
import { build, OUT } from '../scripts/licences.mjs';

describe('third-party licences', () => {
  it('is up to date with the production dependencies', () => {
    expect(readFileSync(OUT, 'utf8')).toBe(build());
  });
  it('credits PDFium and the libraries compiled into it', () => {
    const s = readFileSync(OUT, 'utf8');
    for (const name of ['@embedpdf/pdfium', '@cantoo/pdf-lib', 'PDFium Authors', 'FreeType Project', 'OpenJPEG', 'Little CMS']) expect(s).toContain(name);
  });
});
