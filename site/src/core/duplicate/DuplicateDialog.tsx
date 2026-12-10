'use client'

import React, { useEffect, useId, useRef } from 'react'

import { useDuplicate, type DuplicateRequest } from './useDuplicate'

export type DuplicateDialogClasses = {
  dialog: string
  heading: string
  field: string
  label: string
  input: string
  error: string
  note: string
  actions: string
  button: string
  buttonSecondary: string
}

/**
 * The Duplicate popup: a native dialog asking for the copy's name and (where the collection has
 * one) its slug, both filled in. Open while `request` is set; `onClose` clears it. Drawn with the
 * classes it is given: Payload's look in the admin (./admin/DuplicateHost.tsx), the site's on the
 * front end (src/core/admin-bar/DuplicateButton.tsx).
 */
export const DuplicateDialog: React.FC<{
  request: DuplicateRequest | null
  onClose: () => void
  classes: DuplicateDialogClasses
  apiRoute?: string
  adminRoute?: string
}> = ({ request, onClose, classes, apiRoute, adminRoute }) => {
  const dialog = useRef<HTMLDialogElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const slugInput = useRef<HTMLInputElement>(null)
  const id = useId()
  const { copy, errors, load, phase, setName, setSlug, submit } = useDuplicate(request, {
    adminRoute,
    apiRoute,
  })

  // Open and fill in whenever a new request comes; close when it goes
  useEffect(() => {
    const el = dialog.current
    if (!el) return
    if (request) {
      if (!el.open) el.showModal()
      void load()
    } else if (el.open) {
      el.close()
    }
  }, [request, load])

  // Ready: the name, selected so it can be typed over. An error: the first field it is about
  useEffect(() => {
    if (phase !== 'ready') return
    if (errors.slug && !errors.name) slugInput.current?.focus()
    else {
      nameInput.current?.focus()
      if (!errors.name) nameInput.current?.select()
    }
  }, [phase, errors])

  const shape = request?.shape
  const busy = phase !== 'ready'
  const errorId = (field: string) => `${id}-${field}-error`

  return (
    <dialog
      aria-labelledby={`${id}-heading`}
      className={classes.dialog}
      onClose={onClose}
      ref={dialog}
    >
      {shape && (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          <h2 className={classes.heading} id={`${id}-heading`}>
            Duplicate this {shape.singular}
          </h2>
          <p className={classes.note}>
            {phase === 'loading'
              ? 'Reading the original…'
              : 'Everything is copied into a new draft. Nothing changes on the site until you publish it.'}
          </p>
          {request?.note && <p className={classes.note}>{request.note}</p>}
          {errors.form && (
            <p className={classes.error} role="alert">
              {errors.form}
            </p>
          )}
          <div className={classes.field}>
            <label className={classes.label} htmlFor={`${id}-name`}>
              Name
            </label>
            <input
              aria-describedby={errors.name ? errorId('name') : undefined}
              aria-invalid={errors.name ? true : undefined}
              className={classes.input}
              disabled={busy}
              id={`${id}-name`}
              onChange={(event) => setName(event.target.value)}
              ref={nameInput}
              type="text"
              value={copy.name}
            />
            {errors.name && (
              <p className={classes.error} id={errorId('name')}>
                {errors.name}
              </p>
            )}
          </div>
          {shape.hasSlug && (
            <div className={classes.field}>
              <label className={classes.label} htmlFor={`${id}-slug`}>
                Slug
              </label>
              <input
                aria-describedby={errors.slug ? errorId('slug') : undefined}
                aria-invalid={errors.slug ? true : undefined}
                autoCapitalize="off"
                className={classes.input}
                disabled={busy}
                id={`${id}-slug`}
                onChange={(event) => setSlug(event.target.value)}
                ref={slugInput}
                spellCheck={false}
                type="text"
                value={copy.slug}
              />
              {errors.slug && (
                <p className={classes.error} id={errorId('slug')}>
                  {errors.slug}
                </p>
              )}
            </div>
          )}
          <div className={classes.actions}>
            <button className={classes.button} disabled={busy} type="submit">
              {phase === 'saving' ? 'Copying…' : 'Make the copy'}
            </button>
            <button
              className={classes.buttonSecondary}
              onClick={() => dialog.current?.close()}
              type="button"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </dialog>
  )
}
