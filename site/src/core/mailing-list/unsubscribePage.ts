import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { getCachedGlobal } from '../cache'
import { mainEmail } from '../contacts'
import { isValidUnsubscribe } from './unsubscribe'

/**
 * What the unsubscribe page shows, for a site's own page at /unsubscribe (drawn in its design,
 * with the `unsubscribe` action from ./actions.ts on its button). Opening the link changes nothing
 * (mail scanners open links); only the button does.
 */
export async function getUnsubscribeState(params: { id?: string; token?: string }) {
  const settings = await getCachedGlobal('site-settings')()
  const wording = settings.unsubscribePage
  const valid = isValidUnsubscribe(params.id, params.token)
  const subscriber = valid
    ? await (
        await getPayload({ config: configPromise })
      )
        .findByID({
          collection: 'subscribers',
          depth: 0,
          disableErrors: true,
          id: Number(params.id),
        })
        .catch(() => null)
    : null

  return {
    contactEmail: mainEmail(settings),
    /** For the form's hidden fields */
    id: params.id,
    status: !subscriber ? 'invalid' : subscriber.unsubscribed ? 'done' : 'ask',
    /** The question, with their address in it */
    text: subscriber ? wording.text.replace('{email}', subscriber.email) : '',
    token: params.token,
    wording,
  } as const
}
