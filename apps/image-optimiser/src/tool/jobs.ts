// The PDF tool's three jobs, the switch at the start of the purpose band. The address says which
// is open: `?tool=pdf&job=smaller|pages|protect`.
export type Job = 'smaller' | 'pages' | 'protect';

export const JOBS: readonly { id: Job; label: string; short: string }[] = [
  { id: 'smaller', label: 'Make smaller', short: 'Smaller' },
  { id: 'pages', label: 'Organise pages', short: 'Pages' },
  { id: 'protect', label: 'Protect and clean', short: 'Protect' },
];

export function jobFromSearch(search: string): Job {
  const j = new URLSearchParams(search).get('job');
  return JOBS.some((x) => x.id === j) ? (j as Job) : 'smaller';
}
