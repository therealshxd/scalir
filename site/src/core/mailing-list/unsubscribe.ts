import { createHmac, timingSafeEqual } from 'crypto'

import { getServerSideURL } from '../url'

// Signed with PAYLOAD_SECRET, so a link works without logging in but can't be made up for
// someone else's address
const sign = (id: number | string) =>
  createHmac('sha256', process.env.PAYLOAD_SECRET || '')
    .update(`unsubscribe:${id}`)
    .digest('base64url')
    .slice(0, 32)

export const unsubscribeToken = (id: number | string) => sign(id)

export const unsubscribeUrl = (id: number | string) =>
  `${getServerSideURL()}/unsubscribe?id=${id}&token=${sign(id)}`

export function isValidUnsubscribe(id: unknown, token: unknown) {
  if (typeof id !== 'string' || !/^\d+$/.test(id) || typeof token !== 'string') return false
  const expected = Buffer.from(sign(id))
  const given = Buffer.from(token)
  return expected.length === given.length && timingSafeEqual(expected, given)
}
