import React from 'react'

import RichText from '@/components/RichText'
import { coreUi } from '@/core.ui'
import type { Form } from '@/payload-types'

import { getCachedGlobal } from '../cache'
import { cn } from '../cn'
import { getMapsSettings } from '../maps/maps'

import { FormView } from './FormView'

/**
 * What FormView needs to show a form from the form builder, with its rich text (messages, the
 * confirmation) drawn here on the server. For a site's own component that adds to a form (its own
 * `submit`, `onSent`): pass these from a server component and render FormView with them.
 */
export async function formViewProps({ form, sentFrom }: { form: Form; sentFrom?: string }) {
  const [settings, maps] = await Promise.all([
    getCachedGlobal('site-settings')(),
    getMapsSettings(),
  ])
  const fields = form.fields ?? []
  const lastInput = fields.reduce(
    (last, field, i) => (field.blockType === 'message' ? last : i),
    -1,
  )

  const messages: Record<number, React.ReactNode> = {}
  const footnotes: React.ReactNode[] = []
  fields.forEach((field, i) => {
    if (field.blockType !== 'message' || !field.message) return
    if (i > lastInput) {
      footnotes.push(<RichText data={field.message} key={i} />)
    } else {
      messages[i] = (
        <RichText className={cn('text-sm md:col-span-2', coreUi.muted)} data={field.message} />
      )
    }
  })

  return {
    addressLookup: maps.lookup,
    confirmation: form.confirmationMessage && <RichText data={form.confirmationMessage} />,
    fields: fields.slice(0, lastInput + 1),
    footnote: footnotes.length ? footnotes : undefined,
    formId: form.id,
    formTitle: form.title,
    messages,
    selectLabel: settings.formWording.select,
    sentFrom,
    submitLabel: form.submitButtonLabel || 'Send',
  } satisfies React.ComponentProps<typeof FormView>
}

/**
 * A form from the form builder (Forms collection): two columns on wider screens, half-width fields
 * side by side. The fields and sending happen in FormView. Message blocks after the last field are
 * the small print under the button. `sentFrom` (from `sentFromValue`) sends it from a record's
 * page, to that record's own address (./routes.ts).
 */
export async function FormRenderer(props: { form: Form; sentFrom?: string }) {
  return <FormView {...await formViewProps(props)} />
}
