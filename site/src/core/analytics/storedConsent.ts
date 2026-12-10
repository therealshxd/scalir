import { cookies } from 'next/headers'

import { CONSENT_COOKIE } from './consent'

/**
 * The visitor's cookie answer as their browser last saved it (null: none yet), read on the server
 * for `<Analytics stored={…} />`, so the banner comes with the page instead of after the scripts.
 */
export const storedConsent = async () => (await cookies()).get(CONSENT_COOKIE)?.value ?? null
