'use client'

import { useRowLabel } from '@payloadcms/ui'
import React from 'react'

type Row = { label?: string; phoneDisplay?: string; email?: string }

/** "Sales · 020 1234 5678 · sales@…" as each contact card's title in the admin (Site settings). */
export const ContactRowLabel: React.FC = () => {
  const { data, rowNumber } = useRowLabel<Row>()
  const parts = [data?.label, data?.phoneDisplay, data?.email].filter(Boolean)
  return <span>{parts.length ? parts.join(' · ') : `Contact card ${(rowNumber ?? 0) + 1}`}</span>
}
