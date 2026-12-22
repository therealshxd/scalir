// Saves a PDF with its small objects packed into object streams, and its cross-reference table as a
// stream. pdf-lib's own save does this too, but its writer adds each cross-reference entry with a
// search through every entry so far, so the time grows with the square of the object count (a
// 142-page guide with 71,000 objects took 8 to 29 s, against 3 s without packing). This writer is
// the same as pdf-lib's, except that the entries are collected and sorted once at the end.
//
// It only does a full save of a document that was loaded and edited, as the compressor does. It
// replaces one method on the writer instance and leaves pdf-lib itself alone.
import {
  PDFCrossRefStream, PDFDict, PDFHeader, PDFInvalidObject, PDFName, PDFNumber, PDFObjectStream,
  PDFPageLeaf, PDFPageTree, PDFCatalog, PDFRawStream, PDFStream, PDFStreamWriter, PDFTrailer,
  type PDFDocument, type PDFObject, type PDFRef,
} from '@cantoo/pdf-lib';

// pdf-lib packs 50 objects to a stream; more per stream compress better (3.5 MB down to 3.3 MB on a
// 71,000-object guide), and 200 is still quick for a reader to open.
const OBJECTS_PER_STREAM = 200;
// pdf-lib hands control back to the event loop every 50 objects by default. In a worker nothing
// needs that, and browsers hold each timer back by about 4 ms, which costs seconds on a big file.
const NEVER_YIELD = Number.MAX_SAFE_INTEGER;

type Entry =
  | { type: 1; ref: PDFRef; offset: number }
  | { type: 2; ref: PDFRef; objectStreamRef: PDFRef; index: number };

// pdf-lib's writer keeps these members private; this is the part of it that is used here.
interface WriterInternals {
  context: PDFDocument['context'];
  snapshot: { pdfSize: number; shouldSave(n: number): boolean; prevStartXRef?: number };
  _refToDeleteAfterSave: number;
  createTrailerDict(): PDFDict;
  encrypt(ref: PDFRef, object: PDFObject, security: unknown): void;
  shouldSkipCopiedObjectStream(object: PDFObject): boolean;
  computeIndirectObjectSize(entry: [PDFRef, PDFObject]): number;
  computeBufferSize(incremental: boolean): Promise<unknown>;
}

function computeBufferSize(w: WriterInternals) {
  const { context } = w;
  w._refToDeleteAfterSave = 0;
  const header = context.header as PDFHeader;
  let size = w.snapshot.pdfSize + header.sizeInBytes() + 1 + 1;

  const xrefStream = PDFCrossRefStream.create(w.createTrailerDict(), true);
  // The free entry for object 0 that create() adds is kept, and the rest are added in order below.
  const entries: Entry[] = [];
  const uncompressed: [PDFRef, PDFObject][] = [];
  const chunks: [PDFRef, PDFObject][][] = [];
  const streamRefs: PDFRef[] = [];
  const security = context.security;

  for (const indirect of context.enumerateIndirectObjects()) {
    const [ref, object] = indirect;
    if (!w.snapshot.shouldSave(ref.objectNumber)) continue;
    // The old cross-reference streams and object streams of the source file are rebuilt below.
    if (object instanceof PDFRawStream && object.dict.lookup(PDFName.of('Type')) === PDFName.of('XRef')) continue;
    if (w.shouldSkipCopiedObjectStream(object)) continue;

    const keepWhole =
      ref === context.trailerInfo.Encrypt || object instanceof PDFStream || object instanceof PDFInvalidObject ||
      object instanceof PDFCatalog || object instanceof PDFPageTree || object instanceof PDFPageLeaf ||
      ref.generationNumber !== 0 ||
      (object instanceof PDFDict && object.lookup(PDFName.of('Type')) === PDFName.of('Sig'));

    if (keepWhole) {
      uncompressed.push(indirect);
      if (security) w.encrypt(ref, object, security);
      entries.push({ type: 1, ref, offset: size });
      size += w.computeIndirectObjectSize(indirect);
    } else {
      let chunk = chunks[chunks.length - 1];
      let streamRef = streamRefs[streamRefs.length - 1];
      if (!chunk || chunk.length % OBJECTS_PER_STREAM === 0) {
        chunk = [];
        chunks.push(chunk);
        streamRef = context.nextRef();
        w._refToDeleteAfterSave += 1;
        streamRefs.push(streamRef);
      }
      entries.push({ type: 2, ref, objectStreamRef: streamRef, index: chunk.length });
      chunk.push(indirect);
    }
  }

  for (let i = 0; i < chunks.length; i++) {
    const ref = streamRefs[i];
    const stream = PDFObjectStream.withContextAndObjects(context, chunks[i], true);
    context.assign(ref, stream);
    if (security) w.encrypt(ref, stream, security);
    entries.push({ type: 1, ref, offset: size });
    size += w.computeIndirectObjectSize([ref, stream]);
    uncompressed.push([ref, stream]);
  }

  const xrefRef = context.nextRef();
  w._refToDeleteAfterSave += 1;
  xrefStream.dict.set(PDFName.of('Size'), PDFNumber.of(context.largestObjectNumber + 1));
  entries.push({ type: 1, ref: xrefRef, offset: size });
  const xrefOffset = size;

  // One sort, where pdf-lib searches the whole list for each entry it adds.
  entries.sort((a, b) => a.ref.objectNumber - b.ref.objectNumber);
  const list = (xrefStream as unknown as { entries: unknown[] }).entries;
  for (const e of entries) list.push(e);
  // Entries were not added through the stream's own methods, so its cached tables are still empty.
  (xrefStream as unknown as { entryTuplesCache: { invalidate(): void } }).entryTuplesCache.invalidate();
  (xrefStream as unknown as { maxByteWidthsCache: { invalidate(): void } }).maxByteWidthsCache.invalidate();
  (xrefStream as unknown as { indexCache: { invalidate(): void } }).indexCache.invalidate();
  (xrefStream as unknown as { contentsCache: { invalidate(): void } }).contentsCache.invalidate();

  size += w.computeIndirectObjectSize([xrefRef, xrefStream]);
  uncompressed.push([xrefRef, xrefStream]);
  const trailer = PDFTrailer.forLastCrossRefSectionOffset(xrefOffset);
  size += trailer.sizeInBytes();
  size -= w.snapshot.pdfSize;
  return { size, header, indirectObjects: uncompressed, trailer };
}

/** Save with object streams, in time that grows in step with the size of the file. */
export async function savePacked(pdf: PDFDocument): Promise<Uint8Array> {
  const [major, minor] = pdf.context.header.getVersionString().split('.').map(Number);
  // Object streams need PDF 1.5.
  if (major < 1 || (major === 1 && minor < 5)) pdf.context.header = PDFHeader.forVersion(1, 7);
  const writer = PDFStreamWriter.forContext(pdf.context, NEVER_YIELD) as unknown as WriterInternals & { serializeToBuffer(): Promise<Uint8Array> };
  writer.computeBufferSize = (incremental: boolean) => {
    void incremental;
    return Promise.resolve(computeBufferSize(writer)) as never;
  };
  return writer.serializeToBuffer();
}
