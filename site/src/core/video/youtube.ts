/** The video id from a YouTube watch, short, live or youtu.be link, or null. */
export const youtubeId = (url: string | null | undefined) => {
  if (!url) return null
  try {
    const u = new URL(url)
    const host = u.hostname.replace(/^(www|m)\./, '')
    let id: string | null | undefined
    if (host === 'youtu.be') id = u.pathname.split('/')[1]
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1]
    }
    return id && /^[\w-]{6,}$/.test(id) ? id : null
  } catch {
    return null
  }
}
