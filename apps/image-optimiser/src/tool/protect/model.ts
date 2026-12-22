// What the Protect and clean screens share and can work out without a browser: file names, the
// mapping between a page as it is drawn and a page in PDF points, marks and their words, how the
// check's places are grouped for the person, and the report that can be saved. Pure functions.
import type { Mark, Rect, WordMatch } from '../../pdf/redact';
import type { VerifyResult, AreaCheck } from '../../pdf/verify';
import type { Place } from '../../pdf/scrub';

export type Pill = 'add' | 'remove' | 'redact' | 'details';

export const PILLS: readonly { id: Pill; label: string; short: string }[] = [
  { id: 'add', label: 'Add a password', short: 'Add a password' },
  { id: 'remove', label: 'Remove a password', short: 'Remove a password' },
  { id: 'redact', label: 'Redact', short: 'Redact' },
  { id: 'details', label: 'Hidden details', short: 'Hidden details' },
];

/** `report.pdf` + `-locked` is `report-locked.pdf`. */
export function suffixed(name: string, suffix: string): string {
  const dot = name.toLowerCase().endsWith('.pdf') ? name.length - 4 : name.length;
  return `${name.slice(0, dot)}-${suffix}.pdf`;
}

/** The text of "2 PDFs" and "1 PDF". */
export const pdfs = (n: number) => (n === 1 ? '1 PDF' : `${n} PDFs`);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ---- Pages as drawn and pages in PDF points ----

/** How a page is turned when it is shown (its own /Rotate), clockwise. */
export type Turn = 0 | 90 | 180 | 270;
export interface Fraction { x: number; y: number }

/**
 * The page's unrotated size in points (what rects are measured in), from the size it is shown at.
 * `width` and `height` are as shown, so a page turned a quarter has them the other way round.
 */
export const unturned = (width: number, height: number, turn: Turn): { u: number; v: number } =>
  turn === 90 || turn === 270 ? { u: height, v: width } : { u: width, v: height };

/** A point in PDF user space (from the bottom left) as a fraction of the picture, from its top left. */
export function pointToView(X: number, Y: number, u: number, v: number, turn: Turn): Fraction {
  switch (turn) {
    case 90: return { x: Y / v, y: X / u };
    case 180: return { x: 1 - X / u, y: Y / v };
    case 270: return { x: 1 - Y / v, y: 1 - X / u };
    default: return { x: X / u, y: 1 - Y / v };
  }
}

/** The other way: a place on the picture, as fractions from its top left, as a point in PDF user space. */
export function viewToPoint(fx: number, fy: number, u: number, v: number, turn: Turn): { X: number; Y: number } {
  switch (turn) {
    case 90: return { X: fy * u, Y: fx * v };
    case 180: return { X: (1 - fx) * u, Y: fy * v };
    case 270: return { X: (1 - fy) * u, Y: (1 - fx) * v };
    default: return { X: fx * u, Y: (1 - fy) * v };
  }
}

export interface ViewBox { left: number; top: number; width: number; height: number }

/** A rect in PDF points as a box on the picture, in fractions (0 to 1) of its width and height. */
export function rectToView(r: Rect, u: number, v: number, turn: Turn): ViewBox {
  const a = pointToView(r[0], r[1], u, v, turn), b = pointToView(r[2], r[3], u, v, turn);
  return { left: Math.min(a.x, b.x), top: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}

/** A box on the picture (fractions) as a rect in PDF points: [left, bottom, right, top]. */
export function viewToRect(b: ViewBox, u: number, v: number, turn: Turn): Rect {
  const p = viewToPoint(b.left, b.top, u, v, turn), q = viewToPoint(b.left + b.width, b.top + b.height, u, v, turn);
  return [Math.min(p.X, q.X), Math.min(p.Y, q.Y), Math.max(p.X, q.X), Math.max(p.Y, q.Y)];
}

export const PT_TO_MM = 25.4 / 72;
export const mm = (pt: number) => Math.round(pt * PT_TO_MM);
export const ptFromMm = (m: number) => m / PT_TO_MM;

// ---- Marks ----

export interface UiMark {
  id: string;
  kind: 'word' | 'area';
  /** Zero-based page. */
  page: number;
  rects: Rect[];
  /** The word searched for, for a found word. */
  word?: string;
  /** The text as it is on the page, for the list: "Jane Smith". */
  text?: string;
}

export const markOf = (m: UiMark): Mark => ({ page: m.page, rects: m.rects });

/** The words that marks stand for, once each (any capitals). The check looks for exactly these. */
export function wordsOf(marks: readonly UiMark[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of marks) {
    if (m.kind !== 'word' || !m.word) continue;
    const k = m.word.toLowerCase();
    if (!seen.has(k)) { seen.add(k); out.push(m.word); }
  }
  return out;
}

export const areasOf = (marks: readonly UiMark[]): { page: number; rect: Rect }[] =>
  marks.flatMap((m) => m.rects.map((rect) => ({ page: m.page, rect })));

export const pagesWithMarks = (marks: readonly UiMark[]) => new Set(marks.map((m) => m.page)).size;

/** "This will remove 12 words and 3 areas from 4 pages." */
export function summarise(marks: readonly UiMark[]): string {
  const words = marks.filter((m) => m.kind === 'word').length, areas = marks.length - words;
  const bits = [words ? plural(words, 'word') : '', areas ? plural(areas, 'area') : ''].filter(Boolean).join(' and ');
  return `${bits} on ${plural(pagesWithMarks(marks), 'page')}`;
}

export function markFromFound(m: WordMatch): UiMark {
  return { id: `w:${m.id}`, kind: 'word', page: m.page, rects: m.rects, word: m.word, text: m.match };
}

/** Words typed in the box: commas and new lines separate them. */
export function splitWords(input: string): string[] {
  return input.split(/[,\n]/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

/** The words in `snippet` that match any of `words`, split so the match can be set in bold. */
export function highlight(snippet: string, words: string[]): { text: string; hit: boolean }[] {
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const ws = words.filter(Boolean).map((w) => esc(w).replace(/ /g, '\\s+'));
  if (!ws.length) return [{ text: snippet, hit: false }];
  const re = new RegExp(`(${ws.join('|')})`, 'giu');
  return snippet.split(re).filter((s) => s !== '').map((text, i) => ({ text, hit: i % 2 === 1 }));
}

// ---- What the check looked at, in the person's words ----

export interface LedgerRow { id: string; label: string; places: Place[] }

/** The places of the check, grouped as the screen lists them. */
export const LEDGER_ROWS: readonly LedgerRow[] = [
  { id: 'text', label: 'Page text', places: ['page-text', 'page-content', 'page-resources'] },
  { id: 'title', label: 'Title and properties (author, subject)', places: ['title', 'properties', 'xmp'] },
  { id: 'forms', label: 'Form fields', places: ['form-field', 'form-appearance', 'xfa'] },
  { id: 'notes', label: 'Notes, links and bookmarks', places: ['annotation', 'bookmark', 'named-destination'] },
  { id: 'tags', label: 'Tags for screen readers', places: ['tag'] },
  { id: 'hidden', label: 'Hidden text and attachments', places: ['attachment-name', 'attachment-content', 'javascript', 'layer', 'thumbnail', 'app-data', 'other', 'unused-object', 'file-bytes'] },
];

export interface LedgerLine { id: string; label: string; looked: number; found: number }

/** One line for each kind of place: the words looked for and how many times they were found there. */
export function ledgerLines(v: VerifyResult): LedgerLine[] {
  return LEDGER_ROWS.map((row) => ({
    id: row.id, label: row.label, looked: v.words.length,
    found: v.leaks.filter((l) => row.places.includes(l.place)).length,
  }));
}

/** For the "show every word" disclosure: each word and how many times it was found in each kind of place. */
export function wordLines(v: VerifyResult): { word: string; counts: number[] }[] {
  return v.words.map((word) => ({
    word,
    counts: LEDGER_ROWS.map((row) => row.places.reduce((n, p) => n + (v.byWord[word]?.[p] ?? 0), 0)),
  }));
}

export interface AreaSummary { count: number; notBlack: number; withText: number }
export function areaSummary(areas: AreaCheck[] | null | undefined): AreaSummary {
  const list = Array.isArray(areas) ? areas : [];
  return { count: list.length, notBlack: list.filter((a) => !a.ok).length, withText: list.filter((a) => a.textChars > 0).length };
}

/** Why a check did not pass, or null when it did. */
export function passed(v: VerifyResult, areas: AreaCheck[] | { refusal: unknown } | null | undefined): boolean {
  if (!v.clean || v.unreadable) return false;
  if (areas && !Array.isArray(areas)) return false;
  return !Array.isArray(areas) || areas.every((a) => a.ok);
}

// ---- The report ----

export interface ReportInput {
  fileName: string;
  /** The name the person downloads. */
  outName: string;
  bytes: number;
  sha256: string;
  checkedAt: Date;
  verify: VerifyResult;
  areas: AreaCheck[] | null | undefined;
  /** How the file was made: marks applied, or every page turned into a picture. */
  method: 'marks' | 'pictures';
  unreadableText?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const stamp = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;

/**
 * The check as a plain text file. It says what was looked at and what was found, and carries the
 * SHA-256 of the saved file so it can be tied to the download. It never carries the words, nor
 * the text round them, because then the report would hold what was redacted.
 */
export function buildReport(r: ReportInput): string {
  const lines = ledgerLines(r.verify);
  const a = areaSummary(r.areas);
  const total = lines.reduce((n, l) => n + l.found, 0);
  const col = (s: string, n: number) => s.padEnd(n);
  const out: string[] = [
    'Scalir redaction check',
    '======================',
    '',
    `Checked on:   ${stamp(r.checkedAt)}`,
    `Original:     ${r.fileName}`,
    `Saved file:   ${r.outName}`,
    `Size:         ${r.bytes} bytes`,
    `SHA-256:      ${r.sha256}`,
    `Made by:      ${r.method === 'pictures' ? 'turning every page into a picture, after applying the marks' : 'removing the marked words and areas from a new copy'}`,
    '',
    'What was done',
    'The saved file was opened again from scratch and searched for each word that was marked,',
    'and each marked area was drawn again and read. This was done on the same file that was',
    'downloaded: compare the SHA-256 above with the one of your copy.',
    '',
    `Result: ${total === 0 && a.notBlack === 0 ? 'Checked: nothing left' : 'Not clean'}`,
    `${r.verify.words.length} ${r.verify.words.length === 1 ? 'word' : 'words'} searched for in ${lines.length} kinds of place; ${total} found.`,
    `${a.count} ${a.count === 1 ? 'area' : 'areas'} checked; ${a.notBlack} not solid black or with text left.`,
    '',
    `${col('Place', 44)}${col('Words looked for', 18)}Found`,
    ...lines.map((l) => `${col(l.label, 44)}${col(String(l.looked), 18)}${l.found}`),
    `${col('Marked areas (text and picture)', 44)}${col(String(a.count), 18)}${a.notBlack}`,
    '',
    'What this check cannot see',
    '- Words inside pictures that were not marked. Look at the pages.',
    '- Spellings that were not searched for, such as initials.',
    '- Other copies of the file, such as the original and anything already sent.',
    '',
    'The words that were redacted are not in this report.',
    '',
  ];
  return out.join('\n');
}

export const reportName = (outName: string) => `${outName.replace(/\.pdf$/i, '')}-check.txt`;
