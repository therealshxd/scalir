// The hidden field a form on a record's page carries, kept apart from ./routes.ts (which loads the
// site's src/core.content.ts) so the browser's form code can use it.

/** The hidden field's name; its value is "<collection>:<id>". */
export const SENT_FROM_FIELD = 'sentFrom'

export const sentFromValue = (collection: string, id: number | string) => `${collection}:${id}`
