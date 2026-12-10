import type { CollectionConfig, Config, Plugin } from 'payload'

import { site } from '@/site.config'

// Never copied, whatever a site lists: people's own records and the uploads themselves
const NEVER = new Set(['form-submissions', 'subscribers'])

const refusal = (collection: CollectionConfig | undefined, slug: string): string | null => {
  if (!collection) return `there is no collection "${slug}"`
  if (collection.auth) return `"${slug}" holds logins`
  if (collection.upload) return `"${slug}" holds uploads`
  if (NEVER.has(slug)) return `"${slug}" holds what people sent`
  if (
    !collection.versions ||
    typeof collection.versions !== 'object' ||
    !collection.versions.drafts
  )
    return `"${slug}" has no drafts, so a copy would be live at once`
  return null
}

const withDuplicate = (collection: CollectionConfig): CollectionConfig => {
  const components = collection.admin?.components
  return {
    ...collection,
    admin: {
      ...collection.admin,
      components: {
        ...components,
        edit: {
          ...components?.edit,
          editMenuItems: [
            ...(components?.edit?.editMenuItems ?? []),
            '@/core/duplicate/admin/DuplicateMenuItem#DuplicateMenuItem',
          ],
        },
        // Above the table rather than the header's actions: only the list itself knows which
        // rows are ticked (Payload's SelectionProvider)
        beforeListTable: [
          ...(components?.beforeListTable ?? []),
          {
            path: '@/core/duplicate/admin/DuplicateListAction#DuplicateListAction',
            clientProps: { collection: collection.slug },
          },
        ],
      },
    },
  }
}

/**
 * Duplicate (src/core/duplicate): on each collection in `site.duplicate`, a "Duplicate…" item in
 * the edit screen's ⋯ menu and a Duplicate button above the list (one row ticked). Both open the popup that sends
 * Payload's own duplicate request (`POST /api/<collection>/<id>/duplicate`), so Payload does the
 * copying. Every other collection has Payload's duplicate turned off, so there is only ever the one
 * Duplicate. Add it last, after every plugin that adds a collection.
 */
export const duplicatePlugin =
  (slugs: string[] = site.duplicate ?? []): Plugin =>
  (config: Config): Config => {
    const collections = config.collections ?? []
    for (const slug of slugs) {
      const why = refusal(
        collections.find((c) => c.slug === slug),
        slug,
      )
      if (why) throw new Error(`site.duplicate lists "${slug}", but ${why} (src/core/duplicate)`)
    }
    const listed = new Set(slugs)
    // The popup lives once for the whole admin: the ⋯ menu closes (and unmounts its items) as
    // soon as one is clicked, so the buttons only ask DuplicateHost to open it
    const admin =
      slugs.length > 0
        ? {
            ...config.admin,
            components: {
              ...config.admin?.components,
              providers: [
                ...(config.admin?.components?.providers ?? []),
                '@/core/duplicate/admin/DuplicateHost#DuplicateHost',
              ],
            },
          }
        : config.admin
    return {
      ...config,
      admin,
      collections: collections.map((collection) =>
        listed.has(collection.slug)
          ? withDuplicate(collection)
          : { ...collection, disableDuplicate: true },
      ),
    }
  }
