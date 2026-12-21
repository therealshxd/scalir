// Turns links to pages on this site (a custom address that is exactly a page's path) into page
// references, in section data, header and footer, rich text included. Anchors such as /#tool, other
// sites and unknown paths stay as typed.
type Id = number | string
type Obj = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export const linkPages = <T>(value: T, pageIds: Record<string, Id>): T => {
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk)
    if (!v || typeof v !== 'object') return v
    const o = v as Obj
    // Section and global links: { type: 'custom', url, label, newTab }
    if (o.type === 'custom' && typeof o.url === 'string' && pageIds[o.url]) {
      const { url: _url, ...rest } = o
      return { ...rest, type: 'reference', reference: { relationTo: 'pages', value: pageIds[o.url] } }
    }
    // Rich text links
    if (o.type === 'link' && o.fields?.linkType === 'custom' && pageIds[o.fields.url]) {
      return {
        ...o,
        children: walk(o.children),
        fields: { linkType: 'internal', newTab: false, doc: { relationTo: 'pages', value: pageIds[o.fields.url] } },
      }
    }
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, walk(x)]))
  }
  return walk(value) as T
}
