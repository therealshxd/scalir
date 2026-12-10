'use client'

import type { PayloadAdminBarProps, PayloadMeUser } from '@payloadcms/admin-bar'

import { cn } from '@/utilities/ui'
import { useSelectedLayoutSegments } from 'next/navigation'
import { PayloadAdminBar } from '@payloadcms/admin-bar'
import React, { useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'

import './index.scss'

import { DuplicateButton } from '@/core/admin-bar/DuplicateButton'
import { getEditTarget, subscribeEditTarget } from '@/core/admin-bar/editTarget'
import { getClientSideURL } from '@/core/url'

const baseClass = 'admin-bar'

const collectionLabels = {
  pages: {
    plural: 'Pages',
    singular: 'Page',
  },
}

const Title: React.FC = () => <span>Dashboard</span>

export const AdminBar: React.FC<{
  adminBarProps?: PayloadAdminBarProps
}> = (props) => {
  const { adminBarProps } = props || {}
  const segments = useSelectedLayoutSegments()
  const [show, setShow] = useState(false)
  // Job pages live at /careers/[slug]; /careers itself is a page
  const segment = segments?.[1] === 'careers' && segments.length > 2 ? 'jobs' : segments?.[1]
  // The document the page on screen shows (its route's <EditTarget>), for "Edit …" and Duplicate;
  // otherwise the address decides what "New" makes
  const target = useSyncExternalStore(subscribeEditTarget, getEditTarget, () => null)
  const fromTarget = target?.collection
  const collection = (
    fromTarget && collectionLabels[fromTarget as keyof typeof collectionLabels]
      ? fromTarget
      : collectionLabels[segment as keyof typeof collectionLabels]
        ? segment
        : 'pages'
  ) as keyof typeof collectionLabels
  const router = useRouter()

  const onAuthChange = React.useCallback((user: PayloadMeUser) => {
    setShow(Boolean(user?.id))
  }, [])

  return (
    <div
      className={cn(baseClass, 'py-2 bg-black text-white text-sm', {
        block: show,
        hidden: !show,
      })}
    >
      <div className="site-container flex items-center">
        <PayloadAdminBar
          {...adminBarProps}
          className="py-2 text-white"
          classNames={{
            controls: 'font-medium text-white',
            logo: 'text-white',
            user: 'text-white',
          }}
          cmsURL={getClientSideURL()}
          collectionSlug={collection}
          collectionLabels={{
            plural: collectionLabels[collection]?.plural || 'Pages',
            singular: collectionLabels[collection]?.singular || 'Page',
          }}
          id={target?.id}
          logo={<Title />}
          // Its own Log out sits last in the bar; ours follows Duplicate below, so the bar reads
          // Edit, New, Duplicate, Log out
          logoutProps={{ style: { display: 'none' } }}
          onAuthChange={onAuthChange}
          onPreviewExit={() => {
            fetch('/next/exit-preview').then(() => {
              router.push('/')
              router.refresh()
            })
          }}
          style={{
            backgroundColor: 'transparent',
            flex: '1 1 auto',
            minWidth: 0,
            padding: 0,
            position: 'relative',
            zIndex: 'unset',
          }}
        />
        {/* After "Edit …" and "New …": a draft copy of the item on screen (src/core/duplicate) */}
        <DuplicateButton className="ml-2.5 shrink-0 font-medium text-white" />
        <a className="ml-2.5 shrink-0 text-white" href={`${getClientSideURL()}/admin/logout`}>
          Log out
        </a>
      </div>
    </div>
  )
}
