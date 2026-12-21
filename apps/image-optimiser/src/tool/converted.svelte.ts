// The tally as reactive state for the tool: read once, topped up when this tab adds a batch, and
// refreshed when another tab does. One shared instance per page (a landing page may mount the embed
// more than once). Nothing here is sent anywhere.
import { addConverted, onConvertedChange, readConverted, signupLink } from '../lib/converted';

class Tally {
  bytes = $state(readConverted());
  constructor() {
    onConvertedChange(() => { this.bytes = readConverted(); });
  }
  /** Adds one finished batch's original size. */
  add = (n: number): void => {
    void addConverted(n).then((total) => { this.bytes = total; }).catch(() => {});
  };
}

let shared: Tally | null = null;
export const converted = (): Tally => (shared ??= new Tally());

/** True only in a build that was given an address (VITE_SIGNUP_URL). A literal at build time, so
 *  without one the bundler drops the sign-up sentence from the bundle altogether. */
export const SIGNUP_IN_BUILD: boolean = !!import.meta.env.VITE_SIGNUP_URL;

const inTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
/** The sign-up address for the sentence, or null: not set in this build, or the desktop app. */
export const SIGNUP_URL: string | null = signupLink(import.meta.env.VITE_SIGNUP_URL, inTauri);
