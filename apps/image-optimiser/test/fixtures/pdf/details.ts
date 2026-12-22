// A document with something in every place the hidden-details tool reports: properties, XMP with
// an edit history, attachments, scripts in several places, thumbnails, private application data,
// comments, form data (with XFA), a hidden layer with content, an unused object, and a second saved
// version that still holds the first title.
import {
  PDFDocument, PDFHexString, PDFName, PDFString, StandardFonts,
} from '@cantoo/pdf-lib';
import { appendRevision } from './raw';

const utf16 = (s: string) => PDFHexString.fromText(s);

export const SECRET_FILE_TEXT = 'salary,name\n90000,Jane';
export const FIRST_TITLE = 'Board minutes DRAFT for Jane';

export interface Detailed { bytes: Uint8Array; visibleText: string; hiddenText: string; hiddenFormText: string }

export async function buildDetailed(): Promise<Detailed> {
  const d = await PDFDocument.create({ updateMetadata: false });
  const ctx = d.context;
  d.setTitle(FIRST_TITLE);
  d.setAuthor('Jane Smith'); d.setCreator('Secret CRM 9'); d.setProducer('Scalir test set'); d.setSubject('Minutes'); d.setKeywords(['merger', 'confidential']);
  d.setCreationDate(new Date('2026-01-01T09:30:00Z')); d.setModificationDate(new Date('2026-02-02T10:00:00Z'));
  d.context.lookup(d.context.trailerInfo.Info!, (await import('@cantoo/pdf-lib')).PDFDict).set(PDFName.of('Department'), utf16('Legal'));

  const font = await d.embedFont(StandardFonts.Helvetica);
  const page = d.addPage([595, 842]);
  page.drawText('Visible text stays', { x: 50, y: 780, size: 14, font });
  const visibleText = 'Visible text stays';

  // Layers: one hidden (with text and a drawn form), one shown.
  const hiddenLayer = ctx.register(ctx.obj({ Type: 'OCG', Name: utf16('Secret layer') }));
  const shownLayer = ctx.register(ctx.obj({ Type: 'OCG', Name: utf16('Public layer') }));
  d.catalog.set(PDFName.of('OCProperties'), ctx.obj({ OCGs: [hiddenLayer, shownLayer], D: { Order: [hiddenLayer, shownLayer], OFF: [hiddenLayer], ON: [shownLayer] } }));
  const hiddenForm = ctx.register(ctx.stream('BT /F1 14 Tf 50 560 Td (Hidden form text) Tj ET', { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 595, 842], OC: hiddenLayer, Resources: { Font: { F1: font.ref } } }));
  page.node.setFontDictionary(PDFName.of('F1'), font.ref);
  const res = page.node.Resources()!;
  res.set(PDFName.of('Properties'), ctx.obj({ MC0: hiddenLayer, MC1: shownLayer }));
  res.set(PDFName.of('XObject'), ctx.obj({ Fm1: hiddenForm }));
  page.node.addContentStream(ctx.register(ctx.flateStream([
    '/OC /MC1 BDC BT /F1 14 Tf 50 740 Td (Public layer text stays) Tj ET EMC',
    '/OC /MC0 BDC q BT /F1 14 Tf 50 700 Td (Hidden layer text) Tj ET Q EMC',
    'q /Fm1 Do Q',
    'BT /F1 14 Tf 50 660 Td (After the layers) Tj ET',
  ].join('\n'))));

  // Attachments.
  await d.attach(new TextEncoder().encode(SECRET_FILE_TEXT), 'salaries.csv', { mimeType: 'text/csv' });
  await d.attach(new TextEncoder().encode('just a note'), 'readme.txt', { mimeType: 'text/plain' });

  // Scripts: document script, open action, page action, a link action, a field action.
  d.addJavaScript('startup', 'app.alert("hi")');
  d.catalog.set(PDFName.of('OpenAction'), ctx.obj({ S: 'JavaScript', JS: PDFString.of('this.print()') }));
  page.node.set(PDFName.of('AA'), ctx.obj({ O: { S: 'JavaScript', JS: PDFString.of('app.beep()') } }));

  // Annotations: a link with a script and one without, two comments, a popup.
  const annots = ctx.obj([]);
  const add = (o: object) => { const r = ctx.register(ctx.obj(o as never)); (annots as unknown as { push(r: unknown): void }).push(r); return r; };
  add({ Type: 'Annot', Subtype: 'Link', Rect: [10, 10, 100, 30], A: { S: 'JavaScript', JS: PDFString.of('app.launchURL("x")') } });
  add({ Type: 'Annot', Subtype: 'Link', Rect: [10, 40, 100, 60], A: { S: 'URI', URI: PDFString.of('https://example.com') } });
  add({ Type: 'Annot', Subtype: 'Text', Rect: [400, 700, 420, 720], Contents: utf16('Check the figures with Jane'), T: utf16('Reviewer') });
  add({ Type: 'Annot', Subtype: 'Highlight', Rect: [50, 780, 200, 795], QuadPoints: [50, 795, 200, 795, 50, 780, 200, 780], Contents: utf16('Highlighted') });
  page.node.set(PDFName.of('Annots'), annots);

  // Form with a value, a checked box, and an action on the field.
  const form = d.getForm();
  const name = form.createTextField('customer'); name.setText('Jane Smith'); name.addToPage(page, { x: 50, y: 600, width: 300, height: 22 });
  const agree = form.createCheckBox('agree'); agree.check(); agree.addToPage(page, { x: 50, y: 570, width: 16, height: 16 });
  name.acroField.dict.set(PDFName.of('AA'), ctx.obj({ K: { S: 'JavaScript', JS: PDFString.of('AFNumber_Keystroke(2)') } }));

  // Thumbnail, private data, XMP with a history, an unused object.
  page.node.set(PDFName.of('Thumb'), ctx.register(ctx.stream(new Uint8Array(30), { Width: 10, Height: 10, ColorSpace: 'DeviceRGB', BitsPerComponent: 8 })));
  page.node.set(PDFName.of('PieceInfo'), ctx.obj({ Illustrator: { LastModified: PDFString.of('D:20260101'), Private: {} } }));
  d.catalog.set(PDFName.of('PieceInfo'), ctx.obj({ Photoshop: { LastModified: PDFString.of('D:20260101'), Private: {} } }));
  const xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/" xmlns:stEvt="http://ns.adobe.com/xap/1.0/sType/ResourceEvent#"><xmp:CreatorTool>Secret CRM 9</xmp:CreatorTool><dc:title><rdf:Alt><rdf:li xml:lang="x-default">Board minutes</rdf:li></rdf:Alt></dc:title><xmpMM:History><rdf:Seq><rdf:li><rdf:Description><stEvt:action>created</stEvt:action></rdf:Description></rdf:li><rdf:li><rdf:Description><stEvt:action>saved</stEvt:action></rdf:Description></rdf:li></rdf:Seq></xmpMM:History></rdf:Description></rdf:RDF></x:xmpmeta>';
  d.catalog.set(PDFName.of('Metadata'), ctx.register(ctx.stream(xmp, { Type: 'Metadata', Subtype: 'XML' })));
  ctx.register(ctx.flateStream('orphan bytes left behind by an earlier edit'));

  const first = await d.save({ useObjectStreams: false });
  // XFA, added to a copy loaded with it kept.
  const d2 = await PDFDocument.load(first, { updateMetadata: false, preserveXFA: true });
  const c2 = d2.context;
  const xfa = c2.register(c2.flateStream('<xdp:xdp xmlns:xdp="http://ns.adobe.com/xdp/"><data><customer>Jane Smith</customer></data></xdp:xdp>'));
  d2.catalog.lookup(PDFName.of('AcroForm'), (await import('@cantoo/pdf-lib')).PDFDict).set(PDFName.of('XFA'), c2.obj([PDFString.of('datasets'), xfa]));
  const v1 = await d2.save({ useObjectStreams: false, updateFieldAppearances: false });
  // A second saved version, as an editor makes: the title changes, the old one stays in the file.
  const bytes = appendRevision(v1, 'Info', `<< /Title (Board minutes) /Author (Jane Smith) /Creator (Secret CRM 9) /Producer (Scalir test set) /Subject (Minutes) /Keywords (merger, confidential) /Department (Legal) >>`);
  return { bytes, visibleText, hiddenText: 'Hidden layer text', hiddenFormText: 'Hidden form text' };
}
