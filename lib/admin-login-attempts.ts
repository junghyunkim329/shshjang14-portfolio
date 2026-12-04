import { createHash } from 'node:crypto'
import { isIP } from 'node:net'
import {
  ADMIN_LOGIN_WINDOW_SECONDS,
  getAdminLoginAttemptState,
} from './admin-session-cookie.ts'

const ADMIN_ACCOUNT_ATTEMPT_LIMIT = 20

export type LoginAttemptRecord = {
  _id: string
  count: number
  expiresAt: Date
}

export type LoginAttemptCollection = {
  findOneAndUpdate(
    filter: { _id: string },
    update: { $inc: { count: number }; $setOnInsert: { expiresAt: Date } },
    options: { upsert: true; returnDocument: 'after'; includeResultMetadata: false },
  ): Promise<LoginAttemptRecord | null>
}

export function getAdminLoginAddress(requestHeaders: Headers, onVercel: boolean) {
  const address = onVercel ? requestHeaders.get('x-vercel-forwarded-for') : null
  if (!address || address.includes('%')) return 'unknown'
  const ipVersion = isIP(address)
  if (ipVersion === 4) return address
  if (ipVersion === 6) return new URL(`http://[${address}]`).hostname.slice(1, -1)
  return 'unknown'
}

async function incrementAttempt(
  collection: LoginAttemptCollection,
  key: string,
  expiresAt: Date,
) {
  const record = await collection.findOneAndUpdate(
    { _id: key },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
    { upsert: true, returnDocument: 'after', includeResultMetadata: false },
  )
  if (!record) throw new Error('Admin login attempt was not recorded.')
  return record.count
}

export async function registerAdminLoginAttempt(
  collection: LoginAttemptCollection,
  address: string,
  now = Date.now(),
) {
  const windowMilliseconds = ADMIN_LOGIN_WINDOW_SECONDS * 1000
  const windowStart = Math.floor(now / windowMilliseconds) * windowMilliseconds
  const windowEnd = windowStart + windowMilliseconds
  const expiresAt = new Date(windowEnd)
  const retryAfterSeconds = Math.ceil((windowEnd - now) / 1000)
  const addressKey = createHash('sha256').update(`${address}:${windowStart}`).digest('hex')
  const addressCount = await incrementAttempt(collection, addressKey, expiresAt)
  const addressState = getAdminLoginAttemptState(addressCount, retryAfterSeconds)
  if (!addressState.allowed) return addressState

  const accountCount = await incrementAttempt(collection, `account:${windowStart}`, expiresAt)
  return getAdminLoginAttemptState(accountCount, retryAfterSeconds, ADMIN_ACCOUNT_ATTEMPT_LIMIT)
}
