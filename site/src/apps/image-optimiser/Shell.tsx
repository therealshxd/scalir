import React from 'react'

import type { ShellProps } from '../types'
import { FORMATS, GOALS } from './start'

// The image tool's idle state as plain HTML, rendered by the server before the bundle loads: the
// words search engines read and the size the live tool takes, so the swap moves nothing. It mirrors
// the embed's own idle layout (apps/image-optimiser/src/tool/EmbedTool.svelte); the look is in
// src/styles/app-section.css. No h1 (the page owns it). Every control here is a stand-in: the
// first click (or a dropped file) loads the bundle and the tool replaces this markup. The real
// file input means "Choose files" works as soon as the page does.

export const FAILED_MESSAGE = 'The image tool needs JavaScript to run in your browser.'

// The embed's file types (apps/image-optimiser/src/tool/files.ts → ACCEPT)
const ACCEPT = [
  'image/*',
  ...['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'bmp', 'tif', 'tiff', 'heic', 'heif'].map(
    (e) => `.${e}`,
  ),
].join(',')

const Icon: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => (
  <svg
    aria-hidden="true"
    className={className ? `sh-icon ${className}` : 'sh-icon'}
    focusable="false"
    viewBox="0 0 24 24"
  >
    {children}
  </svg>
)

export const ImageOptimiserShell: React.FC<ShellProps> = ({ anchor, fullAppUrl, start, showFullApp }) => {
  const href = new URL(fullAppUrl)
  if (start.goal) href.searchParams.set('goal', start.goal)
  href.searchParams.set('format', start.outputFormat)
  const fullHref = href.toString()
  const q = `${anchor}-goal-q`
  const fmt = `${anchor}-save-as`
  const drop = `${anchor}-drop-h`

  return (
    <div className="scalir-shell" data-app-shell id={anchor}>
      <section aria-label="Scalir image optimiser" className="sh-panel">
        <div className="sh-band">
          <p className="sh-question" id={q}>
            What are these images for?
          </p>
          <div aria-labelledby={q} className="sh-pills" role="group">
            {GOALS.map((g) => (
              <button
                aria-pressed={start.goal === g.id}
                className="sh-pill"
                data-shell-action
                key={g.id}
                type="button"
              >
                {g.label}
              </button>
            ))}
          </div>
          <p className="sh-recipe">
            {start.goalLabel ? <strong>{start.goalLabel}. </strong> : <strong>Your settings. </strong>}
            {start.recipe}
          </p>
        </div>

        <div className="sh-band">
          <div aria-labelledby={drop} className="sh-drop" role="region">
            <Icon className="sh-drop-icon">
              <path d="M12 15V4" />
              <path d="m7 9 5-5 5 5" />
              <path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
            </Icon>
            <h2 className="sh-drop-h" id={drop}>
              Drop images anywhere on this page
            </h2>
            {/* The lead and the failure message share one cell, so showing the message moves nothing */}
            <div aria-live="polite" className="sh-lead-slot" role="status">
              <p className="sh-drop-lead">They start shrinking the moment they land.</p>
              <p className="sh-failed">{FAILED_MESSAGE}</p>
              <noscript>
                <p className="sh-failed sh-failed--static">{FAILED_MESSAGE}</p>
              </noscript>
            </div>
            <div className="sh-drop-actions">
              <label className="sh-btn sh-btn--primary" htmlFor={`${anchor}-files`}>
                Choose files
              </label>
              <button
                className="sh-btn sh-btn--secondary"
                data-shell-action
                data-shell-folder
                type="button"
              >
                <Icon>
                  <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                </Icon>
                Choose folder…
              </button>
              <button className="sh-btn sh-btn--secondary" data-shell-action type="button">
                Try with sample photos
              </button>
            </div>
            <p className="sh-drop-formats">JPG, PNG, WebP, AVIF, HEIC, GIF, TIFF and BMP</p>
          </div>
          <input
            accept={ACCEPT}
            className="sh-file-input"
            data-shell-input
            id={`${anchor}-files`}
            multiple
            type="file"
          />
        </div>

        <div className="sh-band sh-band--sunken sh-footer">
          <div className="sh-footer-group">
            <div className="sh-format">
              <span className="sh-label" id={fmt}>
                Save as
              </span>
              <div className="sh-seg-frame">
                <div aria-labelledby={fmt} className="sh-seg" role="group">
                  {FORMATS.map((f) => (
                    <button
                      aria-pressed={start.outputFormat === f.id}
                      data-shell-action
                      key={f.id}
                      type="button"
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button
              aria-expanded="false"
              className="sh-quiet"
              data-shell-action
              type="button"
            >
              Fine-tune
              <Icon>
                <path d="m6 9 6 6 6-6" />
              </Icon>
            </button>
          </div>
          <div className="sh-footer-group">
            <span className="sh-private">
              <span aria-hidden="true" className="sh-dot" />0 bytes uploaded
            </span>
            {showFullApp && (
              <a className="sh-quiet sh-quiet--link" href={fullHref} rel="noopener" target="_blank">
                Open full app
                <Icon>
                  <path d="M14 4h6v6" />
                  <path d="M10 14 20 4" />
                  <path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
                </Icon>
              </a>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
