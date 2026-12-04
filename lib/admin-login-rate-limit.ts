import 'server-only'

import { headers } from 'next/headers'
import {
  getAdminLoginAddress,
  registerAdminLoginAttempt as incrementLoginCounters,
  type LoginAttemptRecord,
} from '@/lib/admin-login-attempts'
import { getPortfolioDatabase } from '@/lib/experiences'

let indexPromise: Promise<string> | undefined

export async function registerAdminLoginAttempt() {
  const address = getAdminLoginAddress(await headers(), process.env.VERCEL === '1')
  const database = await getPortfolioDatabase()
  const collection = database.collection<LoginAttemptRecord>(
    'admin-login-attempts',
    { writeConcern: { w: 'majority' } },
  )
  indexPromise ??= collection.createIndex(
    { expiresAt: 1 },
    { expireAfterSeconds: 0 },
  ).catch((error: unknown) => {
    indexPromise = undefined
    throw error
  })
  await indexPromise

  return incrementLoginCounters(collection, address)
}
