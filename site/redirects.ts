import type { NextConfig } from 'next'

// Next strips trailing slashes itself (/features/ answers 308 to /features). The full app is on
// app.scalir.org, so nothing here is about it.
export const redirects: NextConfig['redirects'] = async () => []
