import { Button } from '@payloadcms/ui'
import React from 'react'

/** Above the Applications list in the admin: every application as a CSV file. */
export function ExportApplications() {
  return (
    <div style={{ marginBottom: 'var(--base)' }}>
      <Button buttonStyle="secondary" el="anchor" size="small" url="/next/applications-export">
        Download CSV
      </Button>
    </div>
  )
}
