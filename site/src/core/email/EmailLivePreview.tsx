'use client'

import { useLivePreview } from '@payloadcms/live-preview-react'
import React, { useState } from 'react'

import type { EmailSetting, SiteSetting } from '@/payload-types'

import { getClientSideURL } from '../url'
import { toEmailDesign } from './design'
import { sampleEmail, type SampleEmail } from './template'

const kinds: { label: string; value: SampleEmail }[] = [
  { label: 'Form notification', value: 'notification' },
  { label: 'Confirmation', value: 'confirmation' },
  { label: 'Welcome', value: 'welcome' },
]

/** Sample emails in the design from the admin form, saved or not, via Payload's Live Preview. */
export function EmailLivePreview({
  initialData,
  socials,
}: {
  initialData: EmailSetting
  socials: SiteSetting['socials']
}) {
  const [kind, setKind] = useState<SampleEmail>('notification')
  // depth 1 so a newly picked logo arrives with its URL
  const { data } = useLivePreview<EmailSetting>({
    depth: 1,
    initialData,
    serverURL: getClientSideURL(),
  })
  const design = toEmailDesign(data, { siteUrl: getClientSideURL(), socials })
  const html = sampleEmail(design, kind)
  const { background, text } = design.colours

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          padding: '12px 16px',
          background,
          borderBottom: `1px solid ${text}33`,
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        {kinds.map((k) => (
          <button
            key={k.value}
            onClick={() => setKind(k.value)}
            style={{
              background: k.value === kind ? text : 'transparent',
              border: `1px solid ${text}`,
              borderRadius: 999,
              color: k.value === kind ? background : text,
              cursor: 'pointer',
              fontSize: 13,
              padding: '6px 14px',
            }}
            type="button"
          >
            {k.label}
          </button>
        ))}
      </div>
      <iframe
        sandbox=""
        srcDoc={html}
        style={{ border: 0, flex: 1, width: '100%' }}
        title="Email"
      />
    </div>
  )
}
