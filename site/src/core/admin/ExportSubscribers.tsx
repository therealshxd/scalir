import { Button } from '@payloadcms/ui'
import React from 'react'

import { ImportPanel } from './ImportPanel'

/**
 * Above the Subscribers list: import a spreadsheet (./ImportPanel.tsx) and download the list as
 * CSV (src/core/mailing-list/exportCsv.ts).
 */
export function ExportButtons() {
  return (
    <>
      <ImportPanel />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.5rem' }}>
        <Button buttonStyle="primary" el="anchor" size="medium" url="/api/subscribers/export.csv">
          Export CSV
        </Button>
        <Button
          buttonStyle="secondary"
          el="anchor"
          size="medium"
          url="/api/subscribers/export.csv?all=1"
        >
          Export CSV, including unsubscribed
        </Button>
      </div>
    </>
  )
}
