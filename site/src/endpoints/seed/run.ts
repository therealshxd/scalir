// `pnpm seed`: seeds the database from the command line.
// Uses the same seed as the admin dashboard's button.
import config from '@payload-config'
import { createLocalReq, getPayload } from 'payload'

import { seed } from './index'

const payload = await getPayload({ config })

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SEED !== 'true') {
  payload.logger.error('Seeding is disabled in production unless ALLOW_SEED=true.')
  process.exit(1)
}

const req = await createLocalReq({}, payload)
await seed({ payload, req })
process.exit(0)
