// A document with the same words kept in every place a real file keeps them, for the redaction
// tests: page text in a standard font and in an embedded font, Arabic, text over a photo, the title
// and other properties, XMP metadata, accessibility tags, a form field and its stored appearance,
// XFA form data, a bookmark, notes and attachments. Also a way to place one word in one place of
// an otherwise clean file, to prove the check finds it there.
import { readFileSync, existsSync } from 'node:fs';
import {
  PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFString, StandardFonts, rgb,
  type PDFObject,
} from '@cantoo/pdf-lib';
import { embedWholeFont, findFont, FONT_CANDIDATES } from './build';

const root = (p: string) => new URL(`../../../${p}`, import.meta.url);
const A4: [number, number] = [595, 842];

export const NAME = 'Zephyrine Quillfeather';
export const ACCOUNT = '4417 9921 0035';
export const ARABIC = 'المبيعات';
/** Text that must survive every redaction untouched. */
export const KEEP = ['Quarterly summary for the board', 'Unrelated sentence stays here', 'Opening hours are nine to five', 'Embedded font paragraph stays too'];
export const ARABIC_LINES = ['تقرير الربع الأول', `نمت ${ARABIC} في جميع المناطق بينما بقيت التكاليف مستقرة`, 'وقدم الفريق خدمات جديدة للعملاء في كل سوق'];

const utf16 = (s: string) => PDFHexString.fromText(s);
const ctxOf = (d: PDFDocument) => d.context;

export interface Leaky {
  bytes: Uint8Array;
  /** The words searched for: a name, an account number, an Arabic word. */
  words: string[];
  /** The page (zero-based) with the photograph, where it is, and an area to mark on it. */
  photo: { page: number; rect: [number, number, number, number]; area: [number, number, number, number] };
  hasEmbeddedFont: boolean;
}

/** The base document: some text that is to be kept, and a photo. No secret words yet. */
export async function cleanBase(opts: { photo?: boolean } = {}): Promise<{ d: PDFDocument; page: ReturnType<PDFDocument['addPage']> }> {
  const d = await PDFDocument.create({ updateMetadata: false });
  d.setCreationDate(new Date('2026-01-01T00:00:00Z'));
  d.setModificationDate(new Date('2026-01-01T00:00:00Z'));
  d.setProducer('Scalir test set');
  d.setTitle('Quarterly summary');
  const font = await d.embedFont(StandardFonts.Helvetica);
  const page = d.addPage(A4);
  page.drawText(KEEP[0], { x: 50, y: 780, size: 16, font });
  page.drawText(KEEP[1], { x: 50, y: 750, size: 12, font });
  if (opts.photo) {
    const img = await d.embedJpg(readFileSync(root('samples/konigssee.jpg')));
    page.drawImage(img, { x: 40, y: 330, width: 515, height: 390 });
  }
  return { d, page };
}

/** The whole file: words everywhere. */
export async function buildLeaky(): Promise<Leaky> {
  const d = await PDFDocument.create({ updateMetadata: false });
  d.setCreationDate(new Date('2026-01-01T00:00:00Z'));
  d.setModificationDate(new Date('2026-01-01T00:00:00Z'));
  d.setProducer('Scalir test set');
  d.setTitle(`Report on ${NAME}`);
  d.setAuthor(`${NAME} (author)`);
  d.setSubject(`Account ${ACCOUNT}`);
  d.setKeywords([ACCOUNT, 'confidential']);
  const font = await d.embedFont(StandardFonts.Helvetica);

  // Page 1: a standard font.
  const p1 = d.addPage(A4);
  p1.drawText(KEEP[0], { x: 50, y: 800, size: 16, font });
  p1.drawText(`Customer: ${NAME}`, { x: 50, y: 760, size: 12, font });
  p1.drawText(`The account ${ACCOUNT} was opened in March`, { x: 50, y: 740, size: 12, font });
  p1.drawText(KEEP[1], { x: 50, y: 720, size: 12, font });

  // Page 2: an embedded font, with only the letters it needs mapped.
  const ttf = findFont(FONT_CANDIDATES.arabic);
  let hasEmbeddedFont = false;
  if (ttf) {
    const all = [`Contact ${NAME} today`, KEEP[3], ...ARABIC_LINES].join('');
    const { font: f9, hex } = await embedWholeFont(d, new Uint8Array(readFileSync(ttf)), all);
    const p2 = d.addPage(A4);
    p2.node.setFontDictionary(PDFName.of('F9'), f9);
    const lines = [`Contact ${NAME} today`, KEEP[3]];
    const stream = lines.map((l, i) => `BT /F9 14 Tf 60 ${780 - i * 24} Td <${hex(l)}> Tj ET`).join('\n');
    p2.node.addContentStream(ctxOf(d).register(ctxOf(d).flateStream(stream)));
    // Page 3: Arabic.
    const p4 = d.addPage(A4);
    p4.node.setFontDictionary(PDFName.of('F9'), f9);
    const ar = ARABIC_LINES.map((l, i) => `BT /F9 16 Tf 60 ${780 - i * 30} Td <${hex(l)}> Tj ET`).join('\n');
    p4.node.addContentStream(ctxOf(d).register(ctxOf(d).flateStream(ar)));
    hasEmbeddedFont = true;
  }

  // A page with a photograph and text over it.
  const p3 = d.addPage(A4);
  const img = await d.embedJpg(readFileSync(root('samples/konigssee.jpg')));
  const rect: [number, number, number, number] = [40, 330, 555, 720];
  p3.drawImage(img, { x: rect[0], y: rect[1], width: 515, height: 390 });
  p3.drawText(`Photographed for ${NAME}`, { x: 60, y: 690, size: 18, font, color: rgb(1, 1, 1) });
  p3.drawText('Opening hours are nine to five', { x: 60, y: 300, size: 12, font });
  const photoPage = hasEmbeddedFont ? 3 : 1;

  // The form: a text field with a value and a stored appearance.
  const form = d.getForm();
  const field = form.createTextField('customer');
  field.setText(NAME);
  field.addToPage(p1, { x: 50, y: 600, width: 300, height: 22 });
  const plain = form.createTextField('note');
  plain.setText('nothing secret');
  plain.addToPage(p1, { x: 50, y: 560, width: 300, height: 22 });

  // Notes.
  const ctx = ctxOf(d);
  const note = ctx.register(ctx.obj({
    Type: 'Annot', Subtype: 'Text', Rect: [400, 700, 420, 720], Contents: utf16(`Call ${NAME} back`), T: utf16('Reviewer'), P: p1.ref,
  }));
  const apStream = ctx.register(ctx.stream('BT /Helv 10 Tf 0 0 Td (' + NAME + ') Tj ET', { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 200, 20] }));
  const freeText = ctx.register(ctx.obj({
    Type: 'Annot', Subtype: 'FreeText', Rect: [300, 500, 500, 520], Contents: utf16('A label'), DA: PDFString.of('/Helv 10 Tf 0 g'), AP: { N: apStream }, P: p1.ref,
  }));
  const annots = p1.node.lookupMaybe(PDFName.of('Annots'), PDFArray)!;
  annots.push(note);
  annots.push(freeText);

  // Attachments: the name holds the name, the other's contents do.
  await d.attach(new TextEncoder().encode('harmless text'), `${NAME.replace(' ', '-')}-notes.txt`, { mimeType: 'text/plain' });
  await d.attach(new TextEncoder().encode(`private: ${NAME}`), 'notes.txt', { mimeType: 'text/plain' });

  // Bookmarks.
  const itemA = ctx.nextRef(), itemB = ctx.nextRef(), outlines = ctx.nextRef();
  ctx.assign(itemA, ctx.obj({ Title: utf16(`Summary for ${NAME}`), Parent: outlines, Next: itemB, Dest: [p1.ref, 'Fit'] }));
  ctx.assign(itemB, ctx.obj({ Title: utf16('Appendix'), Parent: outlines, Prev: itemA, Dest: [p1.ref, 'Fit'] }));
  ctx.assign(outlines, ctx.obj({ Type: 'Outlines', First: itemA, Last: itemB, Count: 2 }));
  d.catalog.set(PDFName.of('Outlines'), outlines);

  // Tags: alternative text and replacement text, and the XMP metadata.
  const figure = ctx.nextRef(), tree = ctx.nextRef();
  ctx.assign(figure, ctx.obj({ Type: 'StructElem', S: 'Figure', P: tree, Pg: p1.ref, Alt: utf16(`Portrait of ${NAME}`), ActualText: utf16(`${NAME} signature`), K: 0 }));
  ctx.assign(tree, ctx.obj({ Type: 'StructTreeRoot', K: [figure] }));
  d.catalog.set(PDFName.of('StructTreeRoot'), tree);
  d.catalog.set(PDFName.of('MarkInfo'), ctx.obj({ Marked: true }));
  const xmp = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator><rdf:Seq><rdf:li>${NAME}</rdf:li></rdf:Seq></dc:creator><dc:title><rdf:Alt><rdf:li xml:lang="x-default">Report on ${NAME}</rdf:li></rdf:Alt></dc:title></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;
  d.catalog.set(PDFName.of('Metadata'), ctx.register(ctx.stream(xmp, { Type: 'Metadata', Subtype: 'XML' })));

  const first = await d.save({ useObjectStreams: false });

  // XFA is added to a copy loaded with it kept, since pdf-lib takes it out of anything it edits.
  const d2 = await PDFDocument.load(first, { updateMetadata: false, preserveXFA: true });
  const c2 = d2.context;
  const xfa = c2.register(c2.flateStream(`<xdp:xdp xmlns:xdp="http://ns.adobe.com/xdp/"><xfa:datasets xmlns:xfa="http://www.xfa.org/schema/xfa-data/1.0/"><xfa:data><customer>${NAME}</customer></xfa:data></xfa:datasets></xdp:xdp>`));
  const acro = d2.catalog.lookup(PDFName.of('AcroForm'), PDFDict);
  acro.set(PDFName.of('XFA'), c2.obj([PDFString.of('datasets'), xfa]));
  const bytes = await d2.save({ useObjectStreams: false, updateFieldAppearances: false });

  return {
    bytes, words: [NAME, ACCOUNT, ...(hasEmbeddedFont ? [ARABIC] : [])],
    photo: { page: photoPage, rect, area: [60, 520, 300, 700] }, hasEmbeddedFont,
  };
}

export type Where =
  | 'page-text' | 'embedded-font-text' | 'title' | 'author' | 'xmp' | 'tag-alt' | 'tag-actual' | 'form-value' | 'form-appearance'
  | 'xfa' | 'bookmark' | 'annotation' | 'annotation-appearance' | 'attachment-name' | 'attachment-content' | 'javascript'
  | 'unused-object' | 'content-actual-text' | 'file-tail' | 'hex-string' | 'utf16-string' | 'packed-object';

/** A one-page file with one word in one place, and the file clean everywhere else. */
export async function withWordIn(where: Where, word: string): Promise<Uint8Array> {
  const { d, page } = await cleanBase();
  const ctx = d.context;
  let save = (): Promise<Uint8Array> => d.save({ useObjectStreams: false });
  switch (where) {
    case 'page-text': page.drawText(`Shown: ${word}`, { x: 50, y: 700, size: 12, font: await d.embedFont(StandardFonts.Helvetica) }); break;
    case 'embedded-font-text': {
      const ttf = findFont(FONT_CANDIDATES.arabic);
      if (!ttf) throw new Error('no font');
      const { font, hex } = await embedWholeFont(d, new Uint8Array(readFileSync(ttf)), word);
      page.node.setFontDictionary(PDFName.of('F9'), font);
      page.node.addContentStream(ctx.register(ctx.flateStream(`BT /F9 14 Tf 60 600 Td <${hex(word)}> Tj ET`)));
      break;
    }
    case 'title': d.setTitle(`Notes on ${word}`); break;
    case 'author': d.setAuthor(word); break;
    case 'xmp': d.catalog.set(PDFName.of('Metadata'), ctx.register(ctx.stream(`<x:xmpmeta><rdf:li>${word}</rdf:li></x:xmpmeta>`, { Type: 'Metadata', Subtype: 'XML' }))); break;
    case 'tag-alt': case 'tag-actual': {
      const key = where === 'tag-alt' ? 'Alt' : 'ActualText';
      const figure = ctx.nextRef(), tree = ctx.nextRef();
      ctx.assign(figure, ctx.obj({ Type: 'StructElem', S: 'Figure', P: tree, Pg: page.ref, [key]: utf16(word), K: 0 }));
      ctx.assign(tree, ctx.obj({ Type: 'StructTreeRoot', K: [figure] }));
      d.catalog.set(PDFName.of('StructTreeRoot'), tree);
      break;
    }
    case 'form-value': case 'form-appearance': {
      const field = d.getForm().createTextField('f');
      field.setText(word);
      field.addToPage(page, { x: 50, y: 600, width: 300, height: 22 });
      if (where === 'form-appearance') {
        // The value is cleared, but the stored appearance still draws the word.
        const first = await d.save({ useObjectStreams: false });
        const d2 = await PDFDocument.load(first, { updateMetadata: false });
        d2.getForm().getTextField('f').acroField.dict.delete(PDFName.of('V'));
        return d2.save({ useObjectStreams: false, updateFieldAppearances: false });
      }
      break;
    }
    case 'xfa': {
      d.getForm().createTextField('x').addToPage(page, { x: 50, y: 600, width: 100, height: 20 });
      const first = await d.save({ useObjectStreams: false });
      const d2 = await PDFDocument.load(first, { updateMetadata: false, preserveXFA: true });
      const c2 = d2.context;
      const acro = d2.catalog.lookup(PDFName.of('AcroForm'), PDFDict);
      acro.set(PDFName.of('XFA'), c2.obj([PDFString.of('datasets'), c2.register(c2.flateStream(`<data><v>${word}</v></data>`))]));
      return d2.save({ useObjectStreams: false, updateFieldAppearances: false });
    }
    case 'bookmark': {
      const item = ctx.nextRef(), outlines = ctx.nextRef();
      ctx.assign(item, ctx.obj({ Title: utf16(`Chapter ${word}`), Parent: outlines, Dest: [page.ref, 'Fit'] }));
      ctx.assign(outlines, ctx.obj({ Type: 'Outlines', First: item, Last: item, Count: 1 }));
      d.catalog.set(PDFName.of('Outlines'), outlines);
      break;
    }
    case 'annotation':
      page.node.set(PDFName.of('Annots'), ctx.obj([ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Text', Rect: [400, 700, 420, 720], Contents: utf16(`About ${word}`), P: page.ref }))]));
      break;
    case 'annotation-appearance': {
      const ap = ctx.register(ctx.stream(`BT /Helv 10 Tf 0 0 Td (${word}) Tj ET`, { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 200, 20] }));
      page.node.set(PDFName.of('Annots'), ctx.obj([ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'FreeText', Rect: [300, 500, 500, 520], Contents: utf16('label'), AP: { N: ap }, P: page.ref }))]));
      break;
    }
    case 'attachment-name': await d.attach(new TextEncoder().encode('harmless'), `${word}.txt`, { mimeType: 'text/plain' }); break;
    case 'attachment-content': await d.attach(new TextEncoder().encode(`secret ${word}`), 'notes.txt', { mimeType: 'text/plain' }); break;
    case 'javascript': d.addJavaScript('x', `app.alert("${word}")`); break;
    case 'unused-object': ctx.register(ctx.flateStream(`left behind: ${word}`)); break;
    case 'content-actual-text': {
      const stream = `/Span <</ActualText <${[...`\ufeff${word}`].map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('')}>>> BDC BT 50 650 Td <0041> Tj ET EMC`;
      page.node.addContentStream(ctx.register(ctx.flateStream(stream)));
      break;
    }
    case 'hex-string': d.setSubject(''); ctx.trailerInfo.Info && d.context.lookup(ctx.trailerInfo.Info, PDFDict).set(PDFName.of('Custom'), PDFHexString.of([...new TextEncoder().encode(word)].map((b) => b.toString(16).padStart(2, '0')).join(''))); break;
    case 'utf16-string': d.setKeywords([word]); break;
    case 'packed-object': save = () => d.save({ useObjectStreams: true }); d.setAuthor(word); break;
    case 'file-tail': {
      const bytes = await d.save({ useObjectStreams: false });
      const tail = new TextEncoder().encode(`\n% leftover ${word}\n`);
      const out = new Uint8Array(bytes.length + tail.length);
      out.set(bytes); out.set(tail, bytes.length);
      return out;
    }
  }
  void existsSync; void (null as unknown as PDFObject);
  return save();
}
