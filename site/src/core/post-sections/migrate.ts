import { sql, type MigrateUpArgs } from '@payloadcms/db-postgres'

// For a site moving its posts from one rich text field onto sections (the core README → Post
// sections): its migration calls contentToSections in `up`, after the generated SQL has made the
// section tables, and sectionsToContent in `down`, before it drops them. Plain SQL against the
// tables as they are at that migration, in the collection and every version (LESSONS →
// Migrations): the latest version's block shares its id with the live one, as Payload saves them.

type Args = {
  db: MigrateUpArgs['db']
  /** The collection's table, e.g. posts */
  table?: string
  /** The rich text column the article was in, e.g. content */
  column?: string
}

const ident = (name: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`Not a table or column name: ${name}`)
  return sql.raw(`"${name}"`)
}

/**
 * Each document's rich text becomes its first section, a Text section, in the documents and in
 * every version. Documents that already have sections, or no text, are left alone. The old column
 * is kept as it was.
 */
export async function contentToSections({ db, table = 'posts', column = 'content' }: Args) {
  const main = ident(table)
  const versions = ident(`_${table}_v`)
  const blocks = ident(`${table}_blocks_post_text`)
  const versionBlocks = ident(`_${table}_v_blocks_post_text`)
  const from = ident(column)
  const versionFrom = ident(`version_${column}`)

  await db.execute(sql`
    INSERT INTO ${blocks} ("_order", "_parent_id", "_path", "id", "content")
    SELECT 1, d."id", 'sections', substr(md5(random()::text || d."id"::text || clock_timestamp()::text), 1, 24), d.${from}
    FROM ${main} d
    WHERE d.${from} IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM ${blocks} b WHERE b."_parent_id" = d."id")
  `)
  await db.execute(sql`
    INSERT INTO ${versionBlocks} ("_order", "_parent_id", "_path", "content", "_uuid")
    SELECT 1, v."id", 'version.sections', v.${versionFrom},
      COALESCE(
        CASE WHEN v."latest" THEN (SELECT b."id" FROM ${blocks} b WHERE b."_parent_id" = v."parent_id" AND b."_order" = 1 LIMIT 1) END,
        substr(md5(random()::text || v."id"::text || clock_timestamp()::text), 1, 24)
      )
    FROM ${versions} v
    WHERE v.${versionFrom} IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM ${versionBlocks} b WHERE b."_parent_id" = v."id")
  `)
}

/**
 * The way back: each document's Text sections, in order, joined into its rich text column (the
 * first one's settings, every one's paragraphs), in the documents and every version. Other kinds
 * of section have no place in a single rich text and are lost when `down` drops their tables.
 */
export async function sectionsToContent({ db, table = 'posts', column = 'content' }: Args) {
  const pairs = [
    [ident(table), ident(`${table}_blocks_post_text`), ident(column)],
    [ident(`_${table}_v`), ident(`_${table}_v_blocks_post_text`), ident(`version_${column}`)],
  ] as const
  for (const [docs, blocks, into] of pairs) {
    await db.execute(sql`
      UPDATE ${docs} d
      SET ${into} = jsonb_set(t."first", '{root,children}', t."children")
      FROM (
        SELECT b."_parent_id",
          (array_agg(b."content" ORDER BY b."_order"))[1] AS "first",
          COALESCE(
            (SELECT jsonb_agg(c.child ORDER BY x."_order", c.ord)
             FROM ${blocks} x, jsonb_array_elements(x."content"->'root'->'children') WITH ORDINALITY AS c(child, ord)
             WHERE x."_parent_id" = b."_parent_id"),
            '[]'::jsonb
          ) AS "children"
        FROM ${blocks} b
        WHERE b."content" IS NOT NULL
        GROUP BY b."_parent_id"
      ) t
      WHERE d."id" = t."_parent_id"
    `)
  }
}

type Node = { type?: string; fields?: Record<string, unknown> | null; children?: Node[] } & Record<
  string,
  unknown
>

/** A Media block (the template's photo block: one upload) as the editor's own upload node */
const asUpload = (node: Node, blockType: string, field: string): Node => {
  if (node.type === 'block' && node.fields?.blockType === blockType) {
    const media = node.fields?.[field]
    const id = media && typeof media === 'object' ? (media as { id?: unknown }).id : media
    if (id !== undefined && id !== null)
      return {
        type: 'upload',
        version: 3,
        format: '',
        id: String(node.fields?.id ?? Math.random().toString(16).slice(2, 26)),
        fields: null,
        relationTo: 'media',
        value: id,
      }
  }
  return node.children
    ? { ...node, children: node.children.map((c) => asUpload(c, blockType, field)) }
    : node
}

/**
 * Text sections can't hold the old field's Media blocks (the default editor has no blocks, and a
 * node the editor lacks breaks it in the admin: Lexical error #17). Each becomes the editor's own
 * picture (an upload node, with the same upload), in the documents and every version. Call it
 * after contentToSections. Reads and writes only the rows that hold one.
 */
export async function mediaBlocksToUploads({
  db,
  table = 'posts',
  blockType = 'mediaBlock',
  field = 'media',
}: Args & { blockType?: string; field?: string }) {
  for (const name of [`${table}_blocks_post_text`, `_${table}_v_blocks_post_text`]) {
    const blocks = ident(name)
    const { rows } = (await db.execute(sql`
      SELECT "id", "content" FROM ${blocks}
      WHERE "content"::text LIKE ${`%"blockType":"${blockType}"%`}
         OR "content"::text LIKE ${`%"blockType": "${blockType}"%`}
    `)) as unknown as { rows: { id: string | number; content: { root: Node } }[] }
    for (const row of rows) {
      const content = { ...row.content, root: asUpload(row.content.root, blockType, field) }
      await db.execute(
        sql`UPDATE ${blocks} SET "content" = ${JSON.stringify(content)}::jsonb WHERE "id" = ${row.id}`,
      )
    }
  }
}
