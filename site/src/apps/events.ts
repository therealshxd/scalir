// The image tool's analytics events, listed in src/site.config.ts → analytics.events so Site
// settings can show them and the core's track() accepts them. The tool names them (README →
// "Analytics"); `download-zip`, `save-folder` and `preset` arrive from `data-track` clicks, the
// rest from its `track` callback (src/blocks/AppSection/AppMount.client.tsx).
export const toolEvents = {
  'images-added': { label: 'Images added', plural: 'images added' },
  optimise: { label: 'Batch optimised', plural: 'batches optimised' },
  'optimise-single': { label: 'Single image tuned', plural: 'single images tuned' },
  'compare-opened': { label: 'Compare opened', plural: 'compares opened' },
  'download-zip': { label: 'ZIP downloaded', plural: 'ZIPs downloaded' },
  'save-folder': { label: 'Saved to folder', plural: 'saves to folder' },
  preset: { label: 'Goal chosen', plural: 'goals chosen' },
  goal: { label: 'Goal changed', plural: 'goal changes' },
  format: { label: 'Format changed', plural: 'format changes' },
  'open-full-app': { label: 'Full app opened', plural: 'full app opens' },
  'sample-photos': { label: 'Sample photos tried', plural: 'sample photo tries' },
} as const

export type ToolEvent = keyof typeof toolEvents
