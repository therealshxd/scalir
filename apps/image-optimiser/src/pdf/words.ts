// Finding words the way a person means them: any capitals, any run of spaces or line breaks, and
// in every form a PDF may store them (plain bytes, UTF-8, UTF-16 either way round, as hex). Used
// by the redaction tool both to clean a file and, separately, to check the result.

/** The words as typed: trimmed, runs of white space made one space, empties and repeats dropped. */
export function cleanWords(words: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of words) {
    const t = w.normalize('NFC').replace(/\s+/g, ' ').trim();
    const key = t.toLowerCase();
    if (!t || seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

// Escapes only what has meaning in a pattern. With the u flag, escaping anything else (such as -) is an error.
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** A pattern for one word: capitals ignored, and each space matches any run of white space. */
export function patternFor(word: string): RegExp {
  return new RegExp(escape(word).replace(/ /g, '\\s+'), 'giu');
}

/** Which of the words are in this text (compared as NFKC too, so a ligature does not hide one). */
export function wordsIn(text: string, words: string[]): string[] {
  if (!text) return [];
  const folded = text.normalize('NFKC');
  return words.filter((w) => {
    const re = patternFor(w);
    if (re.test(text)) return true;
    re.lastIndex = 0;
    return re.test(folded);
  });
}

/** The text with every occurrence of the words replaced by one full block each. */
export function maskWords(text: string, words: string[], mask = '\u2588'): string {
  let t = text;
  for (const w of words) t = t.replace(patternFor(w), mask);
  if (wordsIn(t, words).length) {
    t = t.normalize('NFKC');
    for (const w of words) t = t.replace(patternFor(w), mask);
  }
  return t;
}

/** A short window of the text around the first match of a word, for "where is it". */
export function snippet(text: string, word: string, around = 24): string {
  let src = text;
  let m = patternFor(word).exec(src);
  if (!m) {
    src = text.normalize('NFKC');
    m = patternFor(word).exec(src);
  }
  const at = m?.index ?? 0, len = m?.[0].length ?? 0;
  const s = src.slice(Math.max(0, at - around), at + len + around).replace(/\s+/g, ' ');
  return (at > around ? '\u2026' : '') + s + (src.length > at + len + around ? '\u2026' : '');
}

// ---- Bytes ----

const lowerByte = (b: number) => (b >= 65 && b <= 90 ? b + 32 : b);

/** A copy with A to Z folded to a to z, so a plain search ignores capitals. */
export function foldBytes(b: Uint8Array): Uint8Array {
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = lowerByte(b[i]);
  return out;
}

const utf16 = (s: string, le: boolean) => {
  const out = new Uint8Array(s.length * 2);
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    out[i * 2 + (le ? 1 : 0)] = c >> 8;
    out[i * 2 + (le ? 0 : 1)] = c & 255;
  }
  return out;
};

/** Every byte form of one word that a PDF may hold it in (not as hex: see `withHexDecoded`), already folded. */
export function encodings(word: string): Uint8Array[] {
  const w = word.toLowerCase();
  const forms: Uint8Array[] = [];
  if ([...w].every((c) => c.charCodeAt(0) < 256)) {
    forms.push(Uint8Array.from([...w].map((c) => c.charCodeAt(0))));
  }
  const be = utf16(w, false);
  forms.push(new TextEncoder().encode(w), be, utf16(w, true));
  return forms.map(foldBytes);
}

/** Where `needle` first occurs in `hay` (both already folded), or -1. */
export function indexOfBytes(hay: Uint8Array, needle: Uint8Array, from = 0): number {
  const n = needle.length;
  if (n === 0) return -1;
  const first = needle[0];
  for (let i = hay.indexOf(first, from); i !== -1 && i <= hay.length - n; i = hay.indexOf(first, i + 1)) {
    let k = 1;
    while (k < n && hay[i + k] === needle[k]) k++;
    if (k === n) return i;
  }
  return -1;
}

const isHex = (b: number) => (b >= 48 && b <= 57) || (b >= 65 && b <= 70) || (b >= 97 && b <= 102);
const isSpace = (b: number) => b === 32 || b === 9 || b === 10 || b === 13 || b === 12 || b === 0;
const nibble = (b: number) => (b <= 57 ? b - 48 : (b | 32) - 87);

/**
 * The bytes, then the content of every hex string `<4a616e65>` in them decoded, each followed by a
 * zero byte. Hex hides capitals (the hex of "Q" is not the hex of "q"), so a search is run on what
 * the hex stands for.
 */
export function withHexDecoded(b: Uint8Array): Uint8Array {
  const extra: number[] = [];
  for (let i = b.indexOf(60); i !== -1; i = b.indexOf(60, i + 1)) {
    if (b[i + 1] === 60) { i++; continue; } // a dictionary, `<<`
    let j = i + 1;
    const digits: number[] = [];
    while (j < b.length && (isHex(b[j]) || isSpace(b[j]))) { if (!isSpace(b[j])) digits.push(b[j]); j++; }
    if (b[j] !== 62 || digits.length < 2) continue;
    for (let k = 0; k < digits.length; k += 2) extra.push((nibble(digits[k]) << 4) | (k + 1 < digits.length ? nibble(digits[k + 1]) : 0));
    extra.push(0);
    i = j;
  }
  if (!extra.length) return b;
  const out = new Uint8Array(b.length + 1 + extra.length);
  out.set(b);
  out.set(extra, b.length + 1);
  return out;
}

/** Which of the words are in these bytes, in any of the stored forms. Capitals are ignored. */
export function wordsInBytes(bytes: Uint8Array, words: string[], forms?: Map<string, Uint8Array[]>): string[] {
  if (!bytes.length) return [];
  const folded = foldBytes(withHexDecoded(bytes));
  return words.filter((w) => (forms?.get(w) ?? encodings(w)).some((f) => indexOfBytes(folded, f) !== -1));
}

/** The strings a page's content shows, one text per BT to ET block, in two readings of the bytes. */
export function contentTexts(bytes: Uint8Array): string[] {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const out: string[] = [];
  for (const block of s.split(/\bBT\b/)) {
    const body = block.split(/\bET\b/)[0];
    let latin = '', wide = '';
    const take = (buf: number[]) => {
      latin += String.fromCharCode(...buf);
      for (let k = 0; k + 1 < buf.length; k += 2) wide += String.fromCharCode((buf[k] << 8) | buf[k + 1]);
    };
    for (let i = 0; i < body.length; i++) {
      const c = body[i];
      if (c === '(') {
        let depth = 1, j = i + 1;
        const buf: number[] = [];
        while (j < body.length && depth > 0) {
          const d = body[j];
          if (d === '\\') {
            const e = body[j + 1];
            if (e >= '0' && e <= '7') {
              let oct = e, k = j + 2;
              while (k < j + 4 && body[k] >= '0' && body[k] <= '7') oct += body[k++];
              buf.push(parseInt(oct, 8) & 255); j = k; continue;
            }
            const map: Record<string, number> = { n: 10, r: 13, t: 9, b: 8, f: 12 };
            buf.push(e in map ? map[e] : e ? e.charCodeAt(0) : 0); j += 2; continue;
          }
          if (d === '(') depth++;
          else if (d === ')') { depth--; if (depth === 0) break; }
          buf.push(d.charCodeAt(0)); j++;
        }
        take(buf);
        i = j;
      } else if (c === '<' && body[i + 1] !== '<') {
        const end = body.indexOf('>', i);
        if (end < 0) break;
        const hex = body.slice(i + 1, end).replace(/\s+/g, '');
        const buf: number[] = [];
        for (let k = 0; k < hex.length; k += 2) buf.push(parseInt(hex.slice(k, k + 2).padEnd(2, '0'), 16) & 255);
        take(buf);
        i = end;
      } else if (c === '<') i++;
    }
    if (latin) out.push(latin);
    if (wide) out.push(wide);
  }
  return out;
}

const squashed = (s: string) => s.replace(/\s+/g, '').normalize('NFKC').toLowerCase();

/** Which of the words a stream holds: in its bytes, or in the text its content shows (a word split by kerning). */
export function wordsInStream(bytes: Uint8Array, words: string[], asContent: boolean, forms?: Map<string, Uint8Array[]>): string[] {
  const hits = new Set(wordsInBytes(bytes, words, forms));
  if (asContent) {
    const texts = contentTexts(bytes).map(squashed);
    for (const w of words) if (texts.some((t) => t.includes(squashed(w)))) hits.add(w);
  }
  return [...hits];
}

// ---- Right-to-left text ----

const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/u;

/** The word written backwards by character, which is how PDFium returns a right-to-left run. */
export const reversed = (word: string) => [...word].reverse().join('');

/** The forms of a word to look for in PDFium's text of a page: as typed, and backwards if it has right-to-left letters. */
export function pageForms(word: string): string[] {
  return RTL.test(word) ? [word, reversed(word)] : [word];
}
