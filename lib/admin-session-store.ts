import { createHmac, randomBytes } from 'node:crypto'
import type { DeleteResult, InsertOneResult } from 'mongodb'
import { ADMIN_SESSION_DURATION_SECONDS } from './admin-session-cookie.ts'

type AdminCredentials = {
  ADMIN_PASSWORD?: string
  ADMIN_SESSION_SECRET?: string
}

export type AdminSessionRecord = {
  _id: string
  expiresAt: Date
}

export type AdminSessionCollection = {
  insertOne(record: AdminSessionRecord): Promise<InsertOneResult<AdminSessionRecord>>
  findOne(filter: { _id: string; expiresAt: { $gt: Date } }): Promise<AdminSessionRecord | null>
  deleteOne(filter: { _id: string }): Promise<DeleteResult>
}

export function isAdminCredentialConfigured(credentials: AdminCredentials) {
  const { ADMIN_PASSWORD: password, ADMIN_SESSION_SECRET: secret } = credentials
  return Boolean(
    password &&
    password !== 'replace-with-a-strong-unique-password' &&
    secret &&
    Buffer.byteLength(secret) >= 32 &&
    secret !== 'replace-with-at-least-32-random-characters',
  )
}

export function isAdminSessionToken(token: string) {
  return token.length === 43 && /^[A-Za-z0-9_-]+$/.test(token)
}

function getSessionId(credentials: AdminCredentials, token: string) {
  const { ADMIN_PASSWORD: password, ADMIN_SESSION_SECRET: secret } = credentials
  if (!password || !secret || !isAdminCredentialConfigured(credentials)) {
    throw new Error('Admin credentials do not meet the minimum requirements.')
  }

  return createHmac('sha256', secret)
    .update(JSON.stringify(['admin-session-v1', password, token]))
    .digest('hex')
}

export async function issueAdminSession(
  collection: AdminSessionCollection,
  credentials: AdminCredentials,
) {
  const token = randomBytes(32).toString('base64url')
  const result = await collection.insertOne({
    _id: getSessionId(credentials, token),
    expiresAt: new Date(Date.now() + ADMIN_SESSION_DURATION_SECONDS * 1000),
  })
  if (!result.acknowledged) throw new Error('Admin session creation was not acknowledged.')
  return token
}

export async function hasActiveAdminSession(
  collection: AdminSessionCollection,
  credentials: AdminCredentials,
  token: string,
) {
  if (!isAdminSessionToken(token) || !isAdminCredentialConfigured(credentials)) return false
  const record = await collection.findOne({
    _id: getSessionId(credentials, token),
    expiresAt: { $gt: new Date() },
  })
  return record !== null
}

export async function revokeAdminSession(
  collection: AdminSessionCollection,
  credentials: AdminCredentials,
  token: string,
) {
  if (!isAdminSessionToken(token) || !isAdminCredentialConfigured(credentials)) return
  const result = await collection.deleteOne({ _id: getSessionId(credentials, token) })
  if (!result.acknowledged) throw new Error('Admin session deletion was not acknowledged.')
}
