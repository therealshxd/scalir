// The tool's global CSS (generated tokens plus the shared primitives and the face) travels inside
// the JS, like the components' own styles, so a page that mounts the embed needs no stylesheet
// link. `?inline` still runs the CSS through Vite, so the font's relative URL is bundled and
// rewritten for the build's base path. Injected once per document.
import tokensCss from './tokens.css?inline';
import toolCss from './tool.css?inline';

const STYLE_ID = 'scalir-tool-styles';

export function ensureToolStyles(doc: Document | undefined = globalThis.document): void {
  if (!doc || doc.getElementById(STYLE_ID)) return;
  const el = doc.createElement('style');
  el.id = STYLE_ID;
  el.textContent = `${tokensCss}\n${toolCss}`;
  doc.head.appendChild(el);
}
