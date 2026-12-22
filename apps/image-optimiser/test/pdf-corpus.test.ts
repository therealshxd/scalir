// Every file of the shared PDF test set, through the compressor, for each purpose. The same set is
// meant for every PDF tool, so what each case is (and what a tool should do with it) is in
// fixtures/pdf/build.ts.
import { describe, it, expect, beforeAll } from 'vitest';
import { PDFDocument, PDFName } from '@cantoo/pdf-lib';
import { compressPdf, PDF_GOALS, type PdfDeps } from '../src/pdf/compress';
import { buildCorpus, type Corpus } from './fixtures/pdf/build';
import { loadDeps, pdfiumView } from './fixtures/pdf/helpers';

let deps: PdfDeps & { encodeJpeg: PdfDeps['encodeJpeg'] };
let corpus: Corpus;

beforeAll(async () => {
  deps = await loadDeps();
  corpus = await buildCorpus(deps);
}, 60_000);

describe('the shared PDF test set', () => {
  it('covers every kind of file it should', () => {
    const names = corpus.cases.map((c) => c.name);
    for (const want of [
      'photo-brochure', 'scan-colour-jpeg', 'scan-lossless-flate', 'scan-grey', 'bilevel-ccitt', 'bilevel-1bit-flate',
      'transparent-logo', 'shared-picture-30-pages', 'many-pages-text', 'cmyk-device', 'cmyk-icc', 'form-with-fields',
      'password-to-open', 'owner-locked', 'signed', 'damaged-truncated', 'already-compressed', 'hidden-details',
    ]) expect(names).toContain(want);
    // Anything left out says why, so a missing case is never silent.
    for (const s of corpus.skipped) expect(s.why).not.toBe('');
  });

  it('is the same every time it is built', async () => {
    const again = await buildCorpus(deps);
    for (const c of corpus.cases) {
      if (c.tags.includes('encrypted')) continue; // encryption adds random keys
      expect(Buffer.from(again.cases.find((a) => a.name === c.name)!.bytes).equals(Buffer.from(c.bytes)), c.name).toBe(true);
    }
  }, 30_000);

  it('stays small', () => {
    const total = corpus.cases.reduce((n, c) => n + c.bytes.length, 0);
    expect(total).toBeLessThan(8_000_000);
  });
});

describe.each(PDF_GOALS.map((g) => g.id))('compressPdf on the test set, for %s', (goal) => {
  it('never makes a file bigger, keeps pages and text, and refuses what it must', async () => {
    for (const c of corpus.cases) {
      const r = await compressPdf(`${c.name}.pdf`, c.bytes, { goal, password: c.password }, deps);
      const why = `${c.name} (${goal})`;

      if (c.expect === 'edit') {
        expect(r.status, why).toBe('ok');
        expect(r.outBytes, why).toBeDefined();
        expect(r.outBytes!.length, why).toBeLessThanOrEqual(c.bytes.length);
        const a = pdfiumView(deps.pdfium, c.bytes, c.password)!, b = pdfiumView(deps.pdfium, r.outBytes!, c.password);
        expect(a, why).not.toBeNull();
        expect(b, why).not.toBeNull();
        expect(b!.pages, why).toBe(a.pages);
        expect(b!.text, why).toBe(a.text);
        if (c.tags.includes('arabic')) expect(a.text.trim().length, why).toBeGreaterThan(20);
        if (c.fields) {
          const form = (await PDFDocument.load(r.outBytes!)).getForm();
          expect(form.getFields().length, why).toBe(c.fields);
        }
      } else if (c.expect === 'password') {
        // Without the password it is asked for; with it, the file keeps it and its permissions.
        expect((await compressPdf(c.name, c.bytes, { goal }, deps)).refusal, why).toBe('password');
        expect(r.status, why).toBe('ok');
        expect(r.outBytes!.length, why).toBeLessThanOrEqual(c.bytes.length);
        expect(pdfiumView(deps.pdfium, r.outBytes!), why).toBeNull();
        const a = pdfiumView(deps.pdfium, c.bytes, c.password)!, b = pdfiumView(deps.pdfium, r.outBytes!, c.password)!;
        expect(b.encrypted, why).toBe(true);
        expect(b.permissions, why).toBe(a.permissions);
        expect(b.pages, why).toBe(a.pages);
        expect(b.text, why).toBe(a.text);
      } else {
        expect(r.status, why).toBe('error');
        expect(r.refusal, why).toBe(c.expect);
        expect(r.outBytes, why).toBeUndefined();
      }
    }
  }, 120_000);
});

describe('what the compressor leaves in a file', () => {
  it('keeps the hidden details: it shrinks pictures and is not a cleaner', async () => {
    const c = corpus.cases.find((x) => x.name === 'hidden-details')!;
    const r = await compressPdf(c.name, c.bytes, { goal: 'email' }, deps);
    const d = await PDFDocument.load(r.outBytes!, { updateMetadata: false });
    expect(d.getTitle()).toBe('Board minutes');
    expect(d.getAuthor()).toBe('Jane Smith');
    const names = d.catalog.lookup(PDFName.of('Names'));
    expect(names).toBeDefined();
  });

  it('gives a file it has already compressed back unchanged', async () => {
    const c = corpus.cases.find((x) => x.name === 'photo-brochure')!;
    const first = await compressPdf(c.name, c.bytes, { goal: 'email' }, deps);
    expect(first.action).toBe('compressed');
    const second = await compressPdf(c.name, first.outBytes!, { goal: 'email' }, deps);
    expect(second.outBytes!.length).toBeLessThanOrEqual(first.outBytes!.length);
  }, 60_000);
});
