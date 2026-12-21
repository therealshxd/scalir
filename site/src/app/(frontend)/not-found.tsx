import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/ui/button'
import { notFoundDefaults } from '@/NotFound/copy'
import { getGlobal } from '@/utilities/getGlobals'

// The words come from the Page not found global; the defaults cover a database that can't be read
// (the 404 page must always render).
const words = async () => {
  try {
    const global = await getGlobal('not-found', 0)
    return {
      heading: global.heading || notFoundDefaults.heading,
      text: global.text || notFoundDefaults.text,
      homeLabel: global.homeLabel || notFoundDefaults.homeLabel,
    }
  } catch {
    return notFoundDefaults
  }
}

export default async function NotFound() {
  const { heading, text, homeLabel } = await words()
  return (
    <section className="page-hero">
      <div className="site-container">
        <h1 className="page-title">{heading}</h1>
        <p className="page-lead">{text}</p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Button asChild size="lg" variant="brand">
            <Link href="/">
              {homeLabel} <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
