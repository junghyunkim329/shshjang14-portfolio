import 'server-only'

import { createHash } from 'node:crypto'
import { headers } from 'next/headers'
import {
  ADMIN_LOGIN_WINDOW_SECONDS,
  getAdminLoginAttemptState,
} from '@/lib/admin-session-cookie'
import { getPortfolioDatabase } from '@/lib/experiences'

type LoginAttemptRecord = {
  _id: string
  count: number
  expiresAt: Date
}

let indexPromise: Promise<string> | null = null

function getClientAddress(requestHeaders: Headers) {
  const forwarded =
    requestHeaders.get('x-vercel-forwarded-for') ??
    requestHeaders.get('x-forwarded-for')
  return forwarded?.split(',')[0]?.trim() || requestHeaders.get('x-real-ip') || 'unknown'
}

export async function registerAdminLoginAttempt(now = Date.now()) {
  const requestHeaders = await headers()
  const windowMilliseconds = ADMIN_LOGIN_WINDOW_SECONDS * 1000
  const windowStart = Math.floor(now / windowMilliseconds) * windowMilliseconds
  const windowEnd = windowStart + windowMilliseconds
  const key = createHash('sha256')
    .update(`${getClientAddress(requestHeaders)}:${windowStart}`)
    .digest('hex')

  const database = await getPortfolioDatabase()
  const collection = database.collection<LoginAttemptRecord>(
    'admin-login-attempts',
  )
  indexPromise ??= collection.createIndex(
    { expiresAt: 1 },
    { expireAfterSeconds: 0 },
  )
  await indexPromise

  const record = await collection.findOneAndUpdate(
    { _id: key },
    {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt: new Date(windowEnd) },
    },
    { upsert: true, returnDocument: 'after' },
  )
  const retryAfterSeconds = Math.max(1, Math.ceil((windowEnd - now) / 1000))
  return getAdminLoginAttemptState(record?.count ?? 1, retryAfterSeconds)
}
