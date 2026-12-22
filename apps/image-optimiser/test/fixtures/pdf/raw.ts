// An independent look inside a PDF's bytes, written without any of the engine's own code: every
// compressed stream is inflated with fflate and every stream and the file itself are searched for a
// word in each way a PDF may store it. The redaction tests use this to check the engine's own check.
import { unzlibSync } from 'fflate';

/** The text with every hex string `<4a61>` also written out as the characters it stands for. */
const unhex = (t: string) => t + '\n' + [...t.matchAll(/<([0-9a-fA-F\s]{2,})>/g)].map((m) => {
  const h = m[1].replace(/\s+/g, '');
  let o = '';
  for (let i = 0; i + 1 < h.length; i += 2) o += String.fromCharCode(parseInt(h.slice(i, i + 2), 16));
  return o;
}).join('\0');

/** The forms of a word as latin-1 text of the stored bytes. */
function forms(word: string): string[] {
  const w = word.toLowerCase();
  const u16be = [...w].map((c) => String.fromCharCode(c.charCodeAt(0) >> 8) + String.fromCharCode(c.charCodeAt(0) & 255)).join('');
  const u16le = [...w].map((c) => String.fromCharCode(c.charCodeAt(0) & 255) + String.fromCharCode(c.charCodeAt(0) >> 8)).join('');
  const utf8 = Buffer.from(w, 'utf8').toString('latin1');
  const out = [utf8, u16be, u16le];
  if ([...w].every((c) => c.charCodeAt(0) < 256)) out.push(w);
  return out;
}

/** The words found anywhere in the file, in its bytes or in any stream once inflated. */
export function rawHits(bytes: Uint8Array, words: string[]): { word: string; where: string }[] {
  const text = Buffer.from(bytes).toString('latin1');
  const segments: { where: string; data: string }[] = [{ where: 'file bytes', data: unhex(text).toLowerCase() }];
  const re = /stream\r?\n/g;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (text.slice(Math.max(0, m.index - 3), m.index) === 'end') continue;
    const start = m.index + m[0].length;
    const end = text.indexOf('endstream', start);
    if (end < 0) break;
    const raw = bytes.subarray(start, end);
    try {
      const inflated = unzlibSync(raw);
      segments.push({ where: `inflated stream at ${start}`, data: unhex(Buffer.from(inflated).toString('latin1')).toLowerCase() });
    } catch {
      // not a Flate stream (a picture, or already plain): the whole file search covers its bytes
    }
  }
  const found: { word: string; where: string }[] = [];
  for (const w of words) {
    const fs = forms(w);
    for (const s of segments) if (fs.some((f) => s.data.includes(f))) found.push({ word: w, where: s.where });
  }
  return found;
}

export const countStartXref = (b: Uint8Array) => Buffer.from(b).toString('latin1').split('startxref').length - 1;

/** Adds a second version to a classic-xref file, as an editor's "save" does: new bytes at the end, the old ones kept. */
export function appendRevision(v1: Uint8Array, key: 'Info', body: string): Uint8Array {
  const t = Buffer.from(v1).toString('latin1');
  const num = Number(new RegExp(`/${key} (\\d+) 0 R`).exec(t)![1]);
  const size = Number(/\/Size (\d+)/.exec(t)![1]);
  const prev = Number(/startxref\s+(\d+)/.exec(t)![1]);
  const root = /\/Root (\d+ 0 R)/.exec(t)![1];
  const obj = `\n${num} 0 obj\n${body}\nendobj\n`;
  const at = v1.length + obj.indexOf(`${num} 0 obj`) ;
  const xrefAt = v1.length + obj.length;
  const tail = `xref\n${num} 1\n${String(at).padStart(10, '0')} 00000 n \ntrailer\n<< /Size ${size} /Root ${root} /Info ${num} 0 R /Prev ${prev} >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return Buffer.concat([v1, Buffer.from(obj + tail, 'latin1')]);
}

