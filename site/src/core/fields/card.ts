import type { CheckboxField, Condition, Field, GroupField } from 'payload'

/** An on/off switch (a checkbox drawn by src/core/admin/Toggle.tsx). */
export const toggleField = (
  name: string,
  label: string,
  { defaultValue = false, description }: { defaultValue?: boolean; description?: string } = {},
): CheckboxField => ({
  name,
  type: 'checkbox',
  admin: { components: { Field: '@/core/admin/Toggle#Toggle' }, description },
  defaultValue,
  label,
})

const onlyWhen = (field: Field, condition: Condition): Field => {
  const own = field.admin?.condition
  return {
    ...field,
    admin: {
      ...field.admin,
      condition: (data, siblingData, ctx) =>
        condition(data, siblingData, ctx) && (own ? own(data, siblingData, ctx) : true),
    },
  } as Field
}

/**
 * A settings card: one platform or feature in a bordered box (styled in src/core/admin/core.scss).
 * With `toggle`, the card starts with an on/off switch, and its other fields only show while it's
 * on.
 */
export const card = ({
  name,
  label,
  description,
  toggle,
  fields,
}: {
  name: string
  label: string
  description?: string
  /** The switch's label and default; omit for a card that is always on */
  toggle?: { label: string; defaultValue?: boolean }
  fields: Field[]
}): GroupField => ({
  name,
  type: 'group',
  admin: { className: 'settings-card', description, hideGutter: true },
  label,
  fields: toggle
    ? [
        toggleField('enabled', toggle.label, { defaultValue: toggle.defaultValue }),
        ...fields.map((field) => onlyWhen(field, (_, siblingData) => !!siblingData?.enabled)),
      ]
    : fields,
})
