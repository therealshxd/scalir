// What a page passes down to its sections (RenderBlocks `page`): the label and path the page intro
// needs for its breadcrumb trail.
export type BlockPage = { breadcrumb?: string | null; path?: string | null }
