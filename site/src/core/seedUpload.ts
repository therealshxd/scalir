import { createLocalReq, type Payload } from 'payload'

/**
 * A request of its own for each upload a seed makes; pass a fresh `context` object too
 * (`{ ...ctx }`). The S3 storage plugin keeps the file being uploaded on the request and in its
 * context, so uploads sharing them lost their files and resized copies (core/docs/LESSONS.md).
 * Outside the seed's transaction, which is no loss: files can't be rolled back, and the next seed
 * clears any left behind.
 */
export const uploadReq = (payload: Payload) => createLocalReq({}, payload)
