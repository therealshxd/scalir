import type { Field } from 'payload'

/**
 * Who a form submission is from, kept on the submission itself so the list in the admin can show
 * it, search it and sort by it (the answers themselves are rows of field and value, which a list
 * can't show). Filled in when the submission is saved, from its answers; never typed.
 */
export const SENDER_FIELD = 'sender'

type Answer = { field?: string | null; value?: string | null }

// A field's name with only its letters, so "full-name", "full_name" and "fullName" are one name
const key = (name: string | null | undefined) => (name ?? '').toLowerCase().replace(/[^a-z]/g, '')

const NAME = ['name', 'fullname', 'yourname', 'contactname']
const FIRST = ['firstname', 'forename', 'givenname']
const LAST = ['lastname', 'surname', 'familyname']
const EMAIL = ['email', 'emailaddress', 'youremail']

/** The longest a sender's name is kept at: a list column, not a place for an essay. */
const MAX = 120

/**
 * The name typed into the form (or a first and last name), else the email address, else nothing.
 * Line breaks become spaces and the result is cut to a list column's length.
 */
export const senderOf = (answers: Answer[] | null | undefined): string | null => {
  const answer = (names: string[]) =>
    (answers ?? [])
      .find((a) => names.includes(key(a.field)) && typeof a.value === 'string' && a.value.trim())
      ?.value?.trim()
  const sender =
    answer(NAME) || [answer(FIRST), answer(LAST)].filter(Boolean).join(' ') || answer(EMAIL)
  return sender ? sender.replace(/\s+/g, ' ').slice(0, MAX) : null
}

/** On Form submissions: who it is from. The list's first column and the record's title. */
export const senderField: Field = {
  name: SENDER_FIELD,
  type: 'text',
  admin: {
    description: 'The name typed into the form, or the email address where there was no name.',
    position: 'sidebar',
    readOnly: true,
  },
  hooks: {
    // From the answers being saved; an edit that doesn't touch the answers keeps what was there
    beforeChange: [
      ({ data, value }) =>
        Array.isArray(data?.submissionData) ? (senderOf(data.submissionData) ?? value) : value,
    ],
  },
  index: true,
  label: 'From',
}
