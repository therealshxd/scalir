// Choosing pages by typing. No PDF code here, so the screen can use it without loading the engine.

/** Page numbers like "1-3, 5, 8-" as page indexes from 0, in the order typed. Counts from 1, as a
 *  reader does. A range with no end runs to the last page, and one with no start from the first. A
 *  range typed backwards (5-2) gives its pages in reverse. */
export function parsePageRange(text: string, pageCount: number): { pages: number[] } | { error: string } {
  const pages: number[] = [];
  const parts = text.split(/[,;\s]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type pages like 3-7, 10.' };
  for (const part of parts) {
    const m = /^(\d*)(?:(-|–|to)(\d*))?$/.exec(part);
    if (!m || (!m[1] && !m[3])) return { error: `"${part}" is not a page or a range. Type pages like 3-7, 10.` };
    const a = m[1] ? Number(m[1]) : 1;
    const b = m[2] ? (m[3] ? Number(m[3]) : pageCount) : a;
    if (a < 1 || b < 1 || a > pageCount || b > pageCount) return { error: `This document has ${pageCount} pages.` };
    if (a <= b) for (let p = a; p <= b; p++) pages.push(p - 1);
    else for (let p = a; p >= b; p--) pages.push(p - 1);
  }
  return { pages };
}

/** Page indexes cut into runs of `size` pages: 10 pages by 4 gives [0-3], [4-7], [8-9]. */
export function splitEvery(pageCount: number, size: number): number[][] {
  const n = Math.max(1, Math.floor(size));
  const parts: number[][] = [];
  for (let i = 0; i < pageCount; i += n) parts.push(Array.from({ length: Math.min(n, pageCount - i) }, (_, k) => i + k));
  return parts;
}

/** Page indexes cut after the given pages (counting from 1): cuts after 3 and 7 of 10 give 1-3, 4-7, 8-10. */
export function splitAfter(pageCount: number, after: number[]): number[][] {
  const cuts = [...new Set(after.filter((n) => Number.isInteger(n) && n >= 1 && n < pageCount))].sort((a, b) => a - b);
  const parts: number[][] = [];
  let from = 0;
  for (const c of [...cuts, pageCount]) {
    parts.push(Array.from({ length: c - from }, (_, k) => from + k));
    from = c;
  }
  return parts;
}
