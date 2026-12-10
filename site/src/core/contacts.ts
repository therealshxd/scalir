import type { SiteSetting } from '@/payload-types'

// The contact cards in Site settings → Company: each department's phone and email, typed once and
// used everywhere (footer, contact page, form messages, structured data, llms.txt).

export type ContactCard = NonNullable<SiteSetting['contacts']>[number]
type WithContacts = Pick<SiteSetting, 'contacts'>

const byLabel = (settings: WithContacts, label: string) =>
  (settings.contacts ?? []).find((c) => c.label.trim().toLowerCase() === label.trim().toLowerCase())

/** The contact cards, in order. */
export const contactCards = (settings: WithContacts): ContactCard[] => settings.contacts ?? []

/** The main email: the first card with an email address. */
export const mainEmail = (settings: WithContacts) =>
  contactCards(settings).find((c) => c.email)?.email ?? null

/** The main number: the first card with a phone number. */
export const mainPhone = (settings: WithContacts) => {
  const card = contactCards(settings).find((c) => c.phoneDisplay && c.phoneDial)
  return card ? { dial: card.phoneDial!, display: card.phoneDisplay! } : null
}

/** A card's number by its label (any case), or the main number when no label is given. */
export const contactPhone = (settings: WithContacts, label?: string | null) => {
  if (!label?.trim()) return mainPhone(settings)
  const card = byLabel(settings, label)
  return card?.phoneDisplay && card.phoneDial
    ? { dial: card.phoneDial, display: card.phoneDisplay }
    : null
}

/** A card's email by its label (any case), or the main email when no label is given. */
export const contactEmail = (settings: WithContacts, label?: string | null) =>
  label?.trim() ? (byLabel(settings, label)?.email ?? null) : mainEmail(settings)

/**
 * Replaces [phone], [phone: Sales], [email] and [email: Sales] with contact card details (form
 * emails and messages). Square brackets, because the form builder treats {{x}} as an answer. An
 * unknown card leaves an empty string.
 */
export const fillContactTokens = (text: string | null | undefined, settings: WithContacts) =>
  text?.replace(/\[(phone|email)(?::\s*([^\]]+))?\]/gi, (_, kind: string, label?: string) =>
    kind.toLowerCase() === 'phone'
      ? (contactPhone(settings, label)?.display ?? '')
      : (contactEmail(settings, label) ?? ''),
  ) ?? ''
