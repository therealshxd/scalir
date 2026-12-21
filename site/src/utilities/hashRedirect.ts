/**
 * Old links such as `/#/features` (the site used hash routes once) go to `/features`, as the
 * previous site's App.svelte did. Runs before the page paints; the address is replaced, not pushed.
 */
export function hashTarget(hash: string): string | null {
  const legacy = hash.replace(/^#\/?/, '')
  // Only a path: nothing that could become another origin (`//host`) or script
  if (!legacy || legacy.startsWith('/') || /^[a-z][a-z0-9+.-]*:/i.test(legacy)) return null
  return '/' + legacy
}

export const hashRedirectScript = `(function(){var h=location.hash;if(h.indexOf('#/')!==0)return;var t=(${hashTarget.toString()})(h);if(t&&t.indexOf('//')!==0)location.replace(t)})()`
