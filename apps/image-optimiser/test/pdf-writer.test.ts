// The writer that packs a PDF's small objects into object streams. pdf-lib's own writer takes time
// that grows with the square of the object count (71,000 objects took 8 to 29 s), so these tests
// use a file with many objects and a generous time limit that the old writer could not meet.
import { describe, it, expect } from 'vitest';
import { PDFDict, PDFDocument, PDFName, PDFNumber, PDFRef, StandardFonts } from '@cantoo/pdf-lib';
import { savePacked } from '../src/pdf/writer';
import { loadDeps, pdfiumView } from './fixtures/pdf/helpers';

async function manyObjects(count: number): Promise<PDFDocument> {
  const d = await PDFDocument.create({ updateMetadata: false });
  const page = d.addPage([200, 200]);
  page.drawText('Many objects', { x: 20, y: 100, size: 14, font: await d.embedFont(StandardFonts.Helvetica) });
  const refs: PDFRef[] = [];
  for (let i = 0; i < count; i++) refs.push(d.context.register(d.context.obj({ Index: i, Label: `item ${i}` })));
  d.catalog.set(PDFName.of('TestItems'), d.context.obj(refs.slice(0, 10)));
  return d;
}

describe('savePacked', () => {
  it('packs 120,000 objects in seconds, where pdf-lib took minutes', async () => {
    const d = await manyObjects(120_000);
    const t = performance.now();
    const out = await savePacked(d);
    const seconds = (performance.now() - t) / 1000;
    // About 1 s here. pdf-lib's own writer needs about 25 s for this file.
    expect(seconds).toBeLessThan(10);
    // Packed: far smaller than the same objects written one by one.
    const loose = await (await manyObjects(2_000)).save({ useObjectStreams: false });
    const packed = await savePacked(await manyObjects(2_000));
    expect(packed.length).toBeLessThan(loose.length);
    expect(out.length).toBeGreaterThan(0);
  }, 60_000);

  it('writes a file that pdf-lib and PDFium read back, with every object', async () => {
    const out = await savePacked(await manyObjects(3_000));
    const back = await PDFDocument.load(out);
    const items = back.catalog.lookup(PDFName.of('TestItems'));
    expect(items).toBeDefined();
    const sample = (back.context.enumerateIndirectObjects()
      .map(([, o]) => o).filter((o): o is PDFDict => o instanceof PDFDict && o.get(PDFName.of('Index')) instanceof PDFNumber));
    expect(sample).toHaveLength(3_000);
    expect(back.getPageCount()).toBe(1);
    const view = pdfiumView((await loadDeps()).pdfium, out);
    expect(view?.pages).toBe(1);
    expect(view?.text).toContain('Many objects');
    // A cross-reference stream, not a table.
    expect(new TextDecoder('latin1').decode(out)).not.toMatch(/\nxref\n/);
  }, 60_000);

  it('saves an encrypted file that opens with its password', async () => {
    const d = await manyObjects(500);
    d.encrypt({ userPassword: 'pw', ownerPassword: 'pw' });
    const out = await savePacked(d);
    const { pdfium } = await loadDeps();
    expect(pdfiumView(pdfium, out)).toBeNull();
    expect(pdfiumView(pdfium, out, 'pw')?.text).toContain('Many objects');
  }, 30_000);
});
