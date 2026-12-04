import 'server-only'

import { createHash, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import {
  ADMIN_SESSION_COOKIE_NAME,
  createAdminSessionCookie,
} from '@/lib/admin-session-cookie'
import {
  hasActiveAdminSession,
  isAdminCredentialConfigured,
  isAdminSessionToken,
  issueAdminSession,
  revokeAdminSession,
  type AdminSessionRecord,
} from '@/lib/admin-session-store'
import { getPortfolioDatabase } from '@/lib/experiences'

let sessionIndexPromise: Promise<string> | undefined

function getAdminCredentials() {
  return {
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET,
  }
}

async function getSessionCollection() {
  return (await getPortfolioDatabase()).collection<AdminSessionRecord>('admin-sessions', {
    readPreference: 'primary',
    writeConcern: { w: 'majority' },
  })
}

function equalSecret(value: string, expected: string) {
  const valueHash = createHash('sha256').update(value).digest()
  const expectedHash = createHash('sha256').update(expected).digest()
  return timingSafeEqual(valueHash, expectedHash)
}

export function isAdminConfigured() {
  return isAdminCredentialConfigured(getAdminCredentials())
}

export function verifyAdminPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD
  if (!expected || !isAdminConfigured()) return false
  return equalSecret(password, expected)
}

export async function createAdminSession() {
  const collection = await getSessionCollection()
  sessionIndexPromise ??= collection.createIndex(
    { expiresAt: 1 },
    { expireAfterSeconds: 0 },
  ).catch((error: unknown) => {
    sessionIndexPromise = undefined
    throw error
  })
  await sessionIndexPromise

  const cookieStore = await cookies()
  const credentials = getAdminCredentials()
  const previousToken = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value
  if (previousToken) await revokeAdminSession(collection, credentials, previousToken)
  const cookie = createAdminSessionCookie(
    await issueAdminSession(collection, credentials),
    process.env.NODE_ENV === 'production',
  )
  cookieStore.set(cookie.name, cookie.value, cookie.options)
}

export async function hasAdminSession() {
  if (!isAdminConfigured()) return false
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE_NAME)?.value
  if (!token || !isAdminSessionToken(token)) return false

  try {
    return await hasActiveAdminSession(await getSessionCollection(), getAdminCredentials(), token)
  } catch (error) {
    console.error('Failed to read admin session:', error)
    return false
  }
}

export async function deleteAdminSession() {
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE_NAME)?.value
  if (!token || !isAdminSessionToken(token) || !isAdminConfigured()) return
  await revokeAdminSession(await getSessionCollection(), getAdminCredentials(), token)
}
