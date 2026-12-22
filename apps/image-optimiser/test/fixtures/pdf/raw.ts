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
