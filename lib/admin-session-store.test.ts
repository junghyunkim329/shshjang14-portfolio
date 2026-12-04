import assert from 'node:assert/strict'
import test from 'node:test'
import {
  hasActiveAdminSession,
  isAdminCredentialConfigured,
  issueAdminSession,
  revokeAdminSession,
  type AdminSessionCollection,
  type AdminSessionRecord,
} from './admin-session-store.ts'

const credentials = {
  ADMIN_PASSWORD: 'synthetic-password-for-regression',
  ADMIN_SESSION_SECRET: 'synthetic-session-secret-for-regression',
}

function sessionCollection() {
  const records = new Map<string, AdminSessionRecord>()
  const collection: AdminSessionCollection = {
    insertOne: async (record) => {
      records.set(record._id, record)
      return { acknowledged: true, insertedId: record._id }
    },
    findOne: async (filter) => {
      const record = records.get(filter._id)
      return record && record.expiresAt > filter.expiresAt.$gt ? record : null
    },
    deleteOne: async (filter) => ({
      acknowledged: true,
      deletedCount: Number(records.delete(filter._id)),
    }),
  }
  return { collection, records }
}

test('관리자 인증은 비어 있지 않은 비밀번호와 32바이트 세션 비밀을 요구한다', () => {
  assert.equal(isAdminCredentialConfigured(credentials), true)
  assert.equal(isAdminCredentialConfigured({ ...credentials, ADMIN_PASSWORD: 'short' }), true)
  assert.equal(isAdminCredentialConfigured({ ...credentials, ADMIN_PASSWORD: '' }), false)
  assert.equal(isAdminCredentialConfigured({ ...credentials, ADMIN_SESSION_SECRET: 'a'.repeat(31) }), false)
  assert.equal(isAdminCredentialConfigured({ ...credentials, ADMIN_PASSWORD: 'replace-with-a-strong-unique-password' }), false)
  assert.equal(isAdminCredentialConfigured({ ...credentials, ADMIN_SESSION_SECRET: 'replace-with-at-least-32-random-characters' }), false)
})

test('로그아웃 직후 폐기된 세션은 거부되고 별도 세션은 유지된다', async () => {
  const { collection, records } = sessionCollection()
  const token = await issueAdminSession(collection, credentials)
  const otherToken = await issueAdminSession(collection, credentials)
  assert.notEqual(otherToken, token)
  assert.equal(records.has(token), false)
  assert.equal(await hasActiveAdminSession(collection, credentials, token), true)

  await revokeAdminSession(collection, credentials, token)
  assert.equal(await hasActiveAdminSession(collection, credentials, token), false)
  assert.equal(await hasActiveAdminSession(collection, credentials, otherToken), true)
})

test('관리자 비밀번호 또는 세션 비밀을 교체하면 기존 세션이 거부된다', async () => {
  const { collection } = sessionCollection()
  const token = await issueAdminSession(collection, credentials)
  for (const changed of [
    { ...credentials, ADMIN_PASSWORD: 'another-synthetic-admin-password' },
    { ...credentials, ADMIN_SESSION_SECRET: 'another-synthetic-admin-session-secret' },
  ]) {
    assert.equal(await hasActiveAdminSession(collection, changed, token), false)
    const newToken = await issueAdminSession(collection, changed)
    assert.equal(await hasActiveAdminSession(collection, changed, newToken), true)
  }
})

test('기존 형식, 미발급 토큰, 만료된 세션은 승인하지 않는다', async () => {
  const { collection, records } = sessionCollection()
  const token = await issueAdminSession(collection, credentials)
  for (const record of records.values()) record.expiresAt = new Date(0)
  for (const invalidToken of ['1780000000.old-signature', 'a'.repeat(43), token]) {
    assert.equal(await hasActiveAdminSession(collection, credentials, invalidToken), false)
  }
})
