// Hidden details: the scan, removal, and the second scan of the saved copy, on real PDFium and pdf-lib.
import { describe, it, expect, beforeAll } from 'vitest';
import { PDFDocument, PDFName, PDFDict, PDFHexString } from '@cantoo/pdf-lib';
const PDFHexString_ = (s: string) => PDFHexString.fromText(s);
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import { scanDetails, stripDetails, DETAIL_GROUPS, type DetailScan, type DetailItem, type StripResult } from '../src/pdf/details';
import { addPassword } from '../src/pdf/protect';
import { buildCorpus, type Corpus } from './fixtures/pdf/build';
import { buildDetailed, FIRST_TITLE, SECRET_FILE_TEXT, type Detailed } from './fixtures/pdf/details';
import { cleanBase } from './fixtures/pdf/redact';
import { loadDeps, pdfiumView } from './fixtures/pdf/helpers';
import { countStartXref, rawHits } from './fixtures/pdf/raw';
import { openPdf } from '../src/pdf/guard';

let P: WrappedPdfiumModule;
let corpus: Corpus;
let detailed: Detailed;
let scan: DetailScan;
const get = (n: string) => corpus.cases.find((c) => c.name === n)!;

const scanOk = (r: Awaited<ReturnType<typeof scanDetails>>): DetailScan => { if (!r.ok) throw new Error(r.refusal); return r; };
const stripOk = (r: StripResult): Extract<StripResult, { ok: true }> => { if (!r.ok) throw new Error(r.refusal); return r; };
const ids = (s: DetailScan) => s.items.map((i) => i.id);
const byGroup = (s: DetailScan, g: string) => s.items.filter((i) => i.group === g);
const find = (s: DetailScan, id: string): DetailItem => { const i = s.items.find((x) => x.id === id); if (!i) throw new Error(`no item ${id} in ${ids(s)}`); return i; };

beforeAll(async () => {
  const deps = await loadDeps();
  P = deps.pdfium;
  corpus = await buildCorpus(deps);
  detailed = await buildDetailed();
  scan = scanOk(await scanDetails(P, detailed.bytes));
}, 60_000);

describe('scanning', () => {
  it('lists each kind of detail, with its value', () => {
    expect(scan.pages).toBe(1);
    expect(scan.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(find(scan, 'info:Author')).toMatchObject({ group: 'author', label: 'Author', value: 'Jane Smith' });
    expect(find(scan, 'info:Creator').value).toBe('Secret CRM 9');
    expect(find(scan, 'info:Keywords').value).toBe('merger, confidential');
    expect(find(scan, 'info:Department')).toMatchObject({ group: 'author', label: 'Custom field "Department"', value: 'Legal' });
    expect(find(scan, 'info:Title')).toMatchObject({ group: 'title', value: 'Board minutes' });
    expect(find(scan, 'xmp').value).toContain('Secret CRM 9');
    expect(find(scan, 'history:xmp').value).toBe('2 recorded steps');
  });

  it('shows attachments with their names and sizes', () => {
    const files = byGroup(scan, 'attachments');
    expect(files.map((f) => f.label).sort()).toEqual(['readme.txt', 'salaries.csv']);
    const csv = files.find((f) => f.label === 'salaries.csv')!;
    expect(csv.size).toBe(SECRET_FILE_TEXT.length);
    expect(csv.value).toContain('text/csv');
  });

  it('finds scripts in the document, the open action, a page, a link and a field, and not a plain link', () => {
    const labels = byGroup(scan, 'scripts').map((s) => s.label);
    expect(labels).toContain('Document script "startup"');
    expect(labels).toContain('Runs when the file is opened');
    expect(labels).toContain('Page 1 actions (on O)');
    expect(labels.some((l) => l.startsWith('Link or field on page 1'))).toBe(true);
    expect(labels.some((l) => l.startsWith('Form field "customer"'))).toBe(true);
    expect(byGroup(scan, 'scripts').find((s) => s.label === 'Runs when the file is opened')!.value).toContain('this.print()');
    // A link to a web page is content, not a script.
    expect(byGroup(scan, 'scripts').some((s) => /example\.com/.test(s.value ?? ''))).toBe(false);
  });

  it('finds comments but not links, form data with XFA, a hidden layer but not a shown one', () => {
    expect(byGroup(scan, 'comments').map((c) => c.value)).toEqual(expect.arrayContaining(['Check the figures with Jane', 'Highlighted']));
    expect(byGroup(scan, 'comments')).toHaveLength(2);
    const forms = byGroup(scan, 'forms');
    expect(forms.find((f) => f.label === 'Form field "customer"')!.value).toBe('Jane Smith');
    expect(forms.some((f) => f.label === 'Form field "agree"')).toBe(true);
    expect(forms.some((f) => f.id === 'form:xfa')).toBe(true);
    expect(byGroup(scan, 'layers').map((l) => l.label)).toEqual(['Hidden layer "Secret layer"']);
  });

  it('finds thumbnails, private data, saved versions and unused parts', () => {
    expect(find(scan, 'thumbnails').value).toContain('1 stored picture');
    expect(find(scan, 'app-data').value).toMatch(/Illustrator/);
    expect(find(scan, 'app-data').value).toMatch(/Photoshop/);
    expect(scan.versions).toBe(2);
    expect(find(scan, 'history:versions').value).toContain('2 saved versions');
    // The orphan the fixture adds, and the old picture of a field that pdf-lib drew again.
    expect(find(scan, 'history:unused').value).toBe('2 parts');
  });

  it('counts every group, in the order the screen lists them, and covers every group name', () => {
    expect(Object.keys(scan.counts).sort()).toEqual([...DETAIL_GROUPS].sort());
    const order = scan.items.map((i) => DETAIL_GROUPS.indexOf(i.group));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (const g of DETAIL_GROUPS) expect(scan.counts[g]).toBe(byGroup(scan, g).length);
  });

  it('finds nothing to report in a file that has none of these, and does not mistake structure for leftovers', async () => {
    const { d } = await cleanBase();
    const plain = scanOk(await scanDetails(P, await d.save({ useObjectStreams: true })));
    expect(plain.items.map((i) => i.group).filter((g) => g !== 'author' && g !== 'title')).toEqual([]);
    expect(plain.versions).toBe(1);
    for (const name of ['photo-brochure', 'already-compressed', 'form-with-fields', 'many-pages-text']) {
      const s = scanOk(await scanDetails(P, get(name).bytes));
      expect(ids(s).filter((i) => i.startsWith('history:')), name).toEqual([]);
    }
  });

  it('reads the corpus file with attachments and a script', async () => {
    const s = scanOk(await scanDetails(P, get('hidden-details').bytes));
    expect(byGroup(s, 'attachments').map((a) => a.label)).toEqual(['salaries.csv']);
    expect(byGroup(s, 'scripts')).toHaveLength(1);
    expect(find(s, 'info:Author').value).toBe('Jane Smith');
  });

  it('scans a locked file (read only) and a password file with its password, and refuses what it cannot open', async () => {
    expect(scanOk(await scanDetails(P, get('owner-locked').bytes)).pages).toBe(1);
    expect(await scanDetails(P, get('password-to-open').bytes)).toEqual({ ok: false, refusal: 'password' });
    expect(await scanDetails(P, get('password-to-open').bytes, { password: 'bad' })).toEqual({ ok: false, refusal: 'wrong-password' });
    expect(scanOk(await scanDetails(P, get('password-to-open').bytes, { password: 'sesame' })).items.length).toBeGreaterThan(0);
    expect(await scanDetails(P, get('damaged-truncated').bytes)).toEqual({ ok: false, refusal: 'damaged' });
  });

  it('does not change the file', async () => {
    const copy = detailed.bytes.slice();
    await scanDetails(P, detailed.bytes);
    expect(Buffer.from(detailed.bytes).equals(Buffer.from(copy))).toBe(true);
  });
});

describe('removing, and scanning the saved copy again', () => {
  it('removes the chosen groups and keeps the others, and the second scan proves both', async () => {
    const r = stripOk(await stripDetails(P, detailed.bytes, ['attachments', 'scripts', 'history', 'thumbnails', 'app-data']));
    const after = ids(r.scan);
    for (const gone of ['attachments', 'scripts', 'history', 'thumbnails', 'app-data'] as const) expect(r.scan.counts[gone], gone).toBe(0);
    // Kept, because they were not chosen.
    for (const kept of ['info:Author', 'info:Creator', 'info:Title', 'xmp', 'layer:' + find(scan, ids(scan).find((i) => i.startsWith('layer:'))!).id.split(':')[1]]) expect(after, kept).toContain(kept);
    expect(r.scan.counts.comments).toBe(2);
    expect(r.scan.counts.forms).toBe(scan.counts.forms);
    expect(r.scan.versions).toBe(1);
    expect(r.stillThere).toEqual([]);
    // Everything chosen that was found is reported removed.
    expect(r.removed.map((i) => i.id).sort()).toEqual(scan.items.filter((i) => ['attachments', 'scripts', 'history', 'thumbnails', 'app-data'].includes(i.group)).map((i) => i.id).sort());
    // The second scan is of the saved bytes: scanning them again gives the same list.
    expect(ids(scanOk(await scanDetails(P, r.bytes)))).toEqual(after);
    expect(r.scan.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is a full rewrite: no earlier version, and nothing removed is left behind as an unused part', async () => {
    const r = stripOk(await stripDetails(P, detailed.bytes, ['attachments', 'history']));
    expect(countStartXref(r.bytes)).toBe(1);
    expect(Buffer.from(r.bytes.subarray(0, 2000)).equals(Buffer.from(detailed.bytes.subarray(0, 2000)))).toBe(false);
    // The attachment's bytes and the first title were in the file before and are not now.
    expect(rawHits(detailed.bytes, ['salary,name', FIRST_TITLE]).map((h) => h.word).sort()).toEqual(['Board minutes DRAFT for Jane', 'salary,name'].sort());
    expect(rawHits(r.bytes, ['salary,name', 'readme.txt', 'salaries.csv', FIRST_TITLE, 'orphan bytes'])).toEqual([]);
  });

  it('removes one attachment and keeps the other', async () => {
    const id = scan.items.find((i) => i.label === 'salaries.csv')!.id;
    const r = stripOk(await stripDetails(P, detailed.bytes, [id]));
    expect(byGroup(r.scan, 'attachments').map((a) => a.label)).toEqual(['readme.txt']);
    expect(rawHits(r.bytes, ['salary,name'])).toEqual([]);
    expect(rawHits(r.bytes, ['just a note']).length).toBeGreaterThan(0);
    // Unused parts that were already there are kept when the edit history was not chosen.
    expect(ids(r.scan)).toContain('history:unused');
    expect(r.scan.versions).toBe(1);
  });

  it('removes author details, the title when chosen, and the metadata stream', async () => {
    const r = stripOk(await stripDetails(P, detailed.bytes, ['author', 'title']));
    expect(r.scan.counts.author).toBe(0);
    expect(r.scan.counts.title).toBe(0);
    const lib = await PDFDocument.load(r.bytes, { updateMetadata: false });
    expect(lib.getAuthor()).toBeUndefined();
    expect(lib.getTitle()).toBeUndefined();
    expect(lib.catalog.has(PDFName.of('Metadata'))).toBe(false);
    expect(rawHits(r.bytes, ['Secret CRM', 'merger'])).toEqual([]);
    // Comments, forms and so on are untouched.
    expect(r.scan.counts.comments).toBe(2);
  });

  it('removes comments and the notes with them, keeping links', async () => {
    const r = stripOk(await stripDetails(P, detailed.bytes, ['comments']));
    expect(r.scan.counts.comments).toBe(0);
    const lib = await PDFDocument.load(r.bytes, { updateMetadata: false });
    const subtypes = lib.getPage(0).node.Annots()!.asArray().map((a) => (lib.context.lookup(a, PDFDict).get(PDFName.of('Subtype')) as PDFName).decodeText());
    expect(subtypes).toContain('Link');
    expect(subtypes).not.toContain('Text');
    expect(subtypes).not.toContain('Highlight');
    expect(rawHits(r.bytes, ['Check the figures'])).toEqual([]);
  });

  it('clears form data and XFA but keeps the fields', async () => {
    const r = stripOk(await stripDetails(P, detailed.bytes, ['forms']));
    expect(r.scan.counts.forms).toBe(0);
    const lib = await PDFDocument.load(r.bytes, { updateMetadata: false });
    const form = lib.getForm();
    expect(form.getFields().map((f) => f.getName()).sort()).toEqual(['agree', 'customer']);
    expect(form.getTextField('customer').getText()).toBeUndefined();
    expect(form.getCheckBox('agree').isChecked()).toBe(false);
    expect(rawHits(r.bytes, ['Jane Smith'])).toEqual(expect.not.arrayContaining([expect.objectContaining({ where: expect.stringMatching(/xdp/) })]));
    expect(Buffer.from(r.bytes).toString('latin1')).not.toContain('/XFA');
  });

  it('removes scripts so that PDFium finds none', async () => {
    const before = openPdf(P, detailed.bytes);
    if ('refusal' in before) throw new Error('open');
    expect(P.FPDFDoc_GetJavaScriptActionCount(before.doc)).toBeGreaterThan(0);
    before.close();
    const r = stripOk(await stripDetails(P, detailed.bytes, ['scripts']));
    const o = openPdf(P, r.bytes);
    if ('refusal' in o) throw new Error('open');
    expect(P.FPDFDoc_GetJavaScriptActionCount(o.doc)).toBe(0);
    o.close();
    const text = Buffer.from(r.bytes).toString('latin1');
    expect(text).not.toContain('/OpenAction');
    expect(rawHits(r.bytes, ['app.alert', 'this.print', 'AFNumber'])).toEqual([]);
    // The ordinary link is still a link.
    expect(rawHits(r.bytes, ['example.com']).length).toBeGreaterThan(0);
  });

  it('removes a hidden layer with its content, and keeps what is shown', async () => {
    const r = stripOk(await stripDetails(P, detailed.bytes, ['layers']));
    expect(r.scan.counts.layers).toBe(0);
    expect(r.stillThere).toEqual([]);
    const text = pdfiumView(P, r.bytes)!.text;
    expect(text).toContain('Visible text stays');
    expect(text).toContain('Public layer text stays');
    expect(text).toContain('After the layers');
    expect(text).not.toContain(detailed.hiddenText);
    expect(text).not.toContain(detailed.hiddenFormText);
    expect(rawHits(r.bytes, [detailed.hiddenText, detailed.hiddenFormText, 'Secret layer'])).toEqual([]);
    // The original does hold them, in its stored data.
    expect(rawHits(detailed.bytes, [detailed.hiddenText, detailed.hiddenFormText]).length).toBe(2);
    // And the shown layer is still there to switch.
    const lib = await PDFDocument.load(r.bytes, { updateMetadata: false });
    const oc = lib.catalog.lookup(PDFName.of('OCProperties'), PDFDict);
    expect(oc.lookup(PDFName.of('OCGs'))?.toString()).toMatch(/\d+ 0 R/);
  });

  it('leaves a hidden layer in place, and says so, when the page content cannot be read with certainty', async () => {
    const d = await PDFDocument.create({ updateMetadata: false });
    const ctx = d.context;
    const font = await d.embedFont((await import('@cantoo/pdf-lib')).StandardFonts.Helvetica);
    const page = d.addPage([595, 842]);
    const ocg = ctx.register(ctx.obj({ Type: 'OCG', Name: PDFHexString_('Secret') }));
    d.catalog.set(PDFName.of('OCProperties'), ctx.obj({ OCGs: [ocg], D: { OFF: [ocg] } }));
    page.node.setFontDictionary(PDFName.of('F1'), font.ref);
    page.node.Resources()!.set(PDFName.of('Properties'), ctx.obj({ MC0: ocg }));
    // A block that is opened and never closed: nothing can be cut out safely.
    page.node.addContentStream(ctx.register(ctx.flateStream('/OC /MC0 BDC BT /F1 12 Tf 50 700 Td (Still hidden text) Tj ET')));
    const bytes = await d.save({ useObjectStreams: false });
    const r = stripOk(await stripDetails(P, bytes, ['layers']));
    expect(r.stillThere.map((i) => i.group)).toEqual(['layers']);
    expect(r.scan.counts.layers).toBe(1);
    expect(rawHits(r.bytes, ['Still hidden text']).length).toBeGreaterThan(0);
  });

  it('removes everything chosen at once and leaves a clean second scan', async () => {
    const r = stripOk(await stripDetails(P, detailed.bytes, [...DETAIL_GROUPS]));
    expect(r.scan.items).toEqual([]);
    expect(r.stillThere).toEqual([]);
    const view = pdfiumView(P, r.bytes)!;
    expect(view.text).toContain('Visible text stays');
    expect(view.pages).toBe(1);
  });

  it('refuses when nothing is chosen or nothing chosen is there', async () => {
    expect(await stripDetails(P, detailed.bytes, [])).toEqual({ ok: false, refusal: 'nothing-chosen' });
    expect(await stripDetails(P, detailed.bytes, ['info:Nope'])).toEqual({ ok: false, refusal: 'nothing-chosen' });
  });

  it('refuses a signed file and a locked file, and a file that needs its password', async () => {
    expect(await stripDetails(P, get('signed').bytes, ['author'])).toEqual({ ok: false, refusal: 'signed' });
    expect(await stripDetails(P, get('owner-locked').bytes, ['author'])).toEqual({ ok: false, refusal: 'locked' });
    expect(await stripDetails(P, get('password-and-restricted').bytes, ['author'], { password: 'open' })).toEqual({ ok: false, refusal: 'locked' });
    expect(await stripDetails(P, get('password-to-open').bytes, ['author'])).toEqual({ ok: false, refusal: 'password' });
    expect(await stripDetails(P, get('damaged-truncated').bytes, ['author'])).toEqual({ ok: false, refusal: 'damaged' });
  });

  it('keeps the password of a protected file, and its second scan opens with it', async () => {
    const plain = await buildDetailed();
    const locked = await addPassword(P, plain.bytes, { password: 'pw' });
    if (!locked.ok) throw new Error(locked.refusal);
    const r = stripOk(await stripDetails(P, locked.bytes, ['author', 'attachments'], { password: 'pw' }));
    expect(pdfiumView(P, r.bytes, '')).toBeNull();
    expect(pdfiumView(P, r.bytes, 'pw')!.encrypted).toBe(true);
    expect(r.scan.counts.author).toBe(0);
    expect(r.scan.counts.attachments).toBe(0);
    expect(r.scan.counts.comments).toBe(2);
  });

  it('removes details from the corpus file that has attachments and scripts', async () => {
    const r = stripOk(await stripDetails(P, get('hidden-details').bytes, ['author', 'attachments', 'scripts']));
    expect(r.scan.counts.author + r.scan.counts.attachments + r.scan.counts.scripts).toBe(0);
    expect(pdfiumView(P, r.bytes)!.text).toContain('Nothing to see here');
    expect(rawHits(r.bytes, ['Jane Smith', 'salaries.csv', 'Secret CRM'])).toEqual([]);
  });
});
