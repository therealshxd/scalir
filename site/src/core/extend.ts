import type { CollectionConfig, Plugin } from 'payload'

/**
 * A site's own changes to a collection another plugin made, such as the form builder's Form
 * submissions or the core's Subscribers: put it after `corePlugins()` in the site's plugins (Payload
 * runs plugins in their order). `change` gets the collection as built and returns it changed, e.g.
 * with more fields, hooks or an admin view. The server stops at start when the collection isn't
 * there, so a misspelt slug or a plugin in the wrong place can't go unnoticed.
 */
export const extendCollection =
  (slug: string, change: (collection: CollectionConfig) => CollectionConfig): Plugin =>
  (config) => {
    const collections = config.collections ?? []
    if (!collections.some((c) => c.slug === slug))
      throw new Error(
        `extendCollection: there is no "${slug}" collection yet. Put it after corePlugins() in the plugins.`,
      )
    return {
      ...config,
      collections: collections.map((c) => (c.slug === slug ? change(c) : c)),
    }
  }
