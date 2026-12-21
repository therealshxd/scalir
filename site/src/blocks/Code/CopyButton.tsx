'use client'

import { Check, Copy } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'

/** Copies the code to the clipboard and says "Copied" for two seconds (read out politely). */
export const CopyButton: React.FC<{
  code: string
  label: string
  copiedLabel: string
  /** What is copied, so each button of several has its own name ("Copy Docker run") */
  description?: string
}> = ({
  code,
  description,
  label,
  copiedLabel,
}) => {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard blocked: the code is still selectable on screen
    }
  }

  return (
    <>
      <button
        className="st-btn st-btn--secondary st-copy"
        aria-label={description ? `${label} ${description}` : undefined}
        data-copied={copied}
        onClick={copy}
        type="button"
      >
        {copied ? <Check aria-hidden="true" className="st-icon" /> : <Copy aria-hidden="true" className="st-icon" />}
        {copied ? copiedLabel : label}
      </button>
      <span aria-live="polite" className="st-vh" role="status">
        {copied ? copiedLabel : ''}
      </span>
    </>
  )
}
