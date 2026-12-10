import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <section className="page-hero">
      <div className="site-container">
        <div className="eyebrow text-primary">Page not found</div>
        <h1 className="page-title">This page doesn’t exist.</h1>
        <p className="page-lead">
          It may have moved, or the link may be wrong. Head back to the homepage or get in touch and
          we’ll help.
        </p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Button asChild size="lg" variant="brand">
            <Link href="/">
              Back to the homepage <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="heroOutline">
            <Link href="/contact">Contact us</Link>
          </Button>
        </div>
      </div>
    </section>
  )
}
