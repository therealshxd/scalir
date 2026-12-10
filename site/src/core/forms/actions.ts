'use server'

import { sendForm, type FormState } from './send'

export type { FormState }

/**
 * A form from the form builder, sent from the browser (./FormView.tsx): checked, spam-checked and
 * saved by ./send.ts, which sends its emails.
 */
export async function submitForm(
  formId: number,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  return sendForm(formId, formData)
}
