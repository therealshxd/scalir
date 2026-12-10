import { getServerSideURL } from '../url'
import { CALLBACK_PATH, RESULT_PARAM } from './constants'

// Addresses for the reviews module's routes (src/app/(frontend)/next/google-reviews). Server only.

/**
 * Where Google sends the admin back to, on the site's own address: listed on Shad Digital's OAuth
 * client as an authorised redirect URI, for every address a site runs on (the connection panel
 * shows it)
 */
export const redirectUri = () => `${getServerSideURL()}${CALLBACK_PATH}`

/** Back to Site settings, with how it went for the connection panel to say */
export const backToSettings = (result: string) =>
  `${getServerSideURL()}/admin/globals/site-settings?${RESULT_PARAM}=${encodeURIComponent(result)}`

export const answer = (ok: boolean, message: string, status = 200) =>
  Response.json({ ok, message }, { status })
