import React from 'react'

import type { CodeBlock as Props } from '@/payload-types'

import { Section } from '../Section'
import { CopyButton } from './CopyButton'

export const CodeBlockComponent: React.FC<Props> = ({
  heading,
  subheading,
  anchor,
  intro,
  code,
  language,
  copyLabel,
  copiedLabel,
}) => (
  <Section anchor={anchor} heading={heading} subheading={subheading}>
    {intro && <p className="st-code-intro">{intro}</p>}
    <div className="st-code">
      <pre aria-label={language || heading || undefined} tabIndex={0}>
        <code>{code}</code>
      </pre>
      <CopyButton
        code={code}
        copiedLabel={copiedLabel || 'Copied'}
        description={heading || language || intro || ''}
        label={copyLabel || 'Copy'}
      />
    </div>
  </Section>
)
