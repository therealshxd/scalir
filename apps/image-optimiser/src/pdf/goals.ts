// The PDF tool's four purposes. Kept apart from the compressor, so the pickers and the session
// can use them without loading PDFium or pdf-lib.
export type PdfGoalId = 'email' | 'web' | 'print' | 'smallest';

export interface PdfGoal {
  id: PdfGoalId;
  label: string;
  ppi: number;       // pixels per inch at the size the picture is shown
  quality: number;   // JPEG quality
  keepPrintColours: boolean;
  blurb: string;
}

export const PDF_GOALS: readonly PdfGoal[] = [
  { id: 'email', label: 'Email', ppi: 150, quality: 72, keepPrintColours: false, blurb: 'Small enough to attach, sharp on any screen.' },
  { id: 'web', label: 'Website', ppi: 110, quality: 68, keepPrintColours: false, blurb: 'Quick to open in a browser.' },
  { id: 'print', label: 'Print', ppi: 300, quality: 85, keepPrintColours: true, blurb: 'Full print quality, with print colours kept.' },
  { id: 'smallest', label: 'Smallest', ppi: 100, quality: 55, keepPrintColours: false, blurb: 'As small as it gets while staying readable.' },
];

export const pdfGoalById = (id: string): PdfGoal | undefined => PDF_GOALS.find((g) => g.id === id);
