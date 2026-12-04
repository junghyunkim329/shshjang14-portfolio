import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getAdminLoginAddress,
  registerAdminLoginAttempt,
  type LoginAttemptCollection,
} from './admin-login-attempts.ts'

function attemptCollection(): LoginAttemptCollection {
  const counts = new Map<string, number>()
  return {
    findOneAndUpdate: async (filter, update) => {
      const id = filter._id
      const count = (counts.get(id) ?? 0) + update.$inc.count
      counts.set(id, count)
      return { _id: id, count, expiresAt: update.$setOnInsert.expiresAt }
    },
  }
}

test('동일 IP의 6번째 로그인 시도를 제한하고 다음 구간에 복구한다', async () => {
  const collection = attemptCollection()
  const address = '192.0.2.1'
  for (let i = 0; i < 5; i++) {
    assert.equal((await registerAdminLoginAttempt(collection, address, 10)).allowed, true)
  }
  assert.deepEqual(await registerAdminLoginAttempt(collection, address, 10), {
    allowed: false,
    retryAfterSeconds: 900,
  })
  assert.equal((await registerAdminLoginAttempt(collection, address, 900_000)).allowed, true)
})

test('IP가 달라도 한 구간의 계정 전체 한도가 적용된다', async () => {
  const collection = attemptCollection()
  const attempts = await Promise.all(Array.from({ length: 21 }, (_, i) =>
    registerAdminLoginAttempt(collection, `192.0.2.${i + 1}`, 899_999),
  ))
  assert.equal(attempts.filter(({ allowed }) => allowed).length, 20)
  assert.deepEqual(attempts.find(({ allowed }) => !allowed), { allowed: false, retryAfterSeconds: 1 })
  assert.equal((await registerAdminLoginAttempt(collection, '192.0.2.22', 900_000)).allowed, true)
})

test('IP 제한으로 거부된 시도는 계정 전체 한도를 소진하지 않는다', async () => {
  const collection = attemptCollection()
  for (let i = 0; i < 25; i++) {
    await registerAdminLoginAttempt(collection, '192.0.2.1', 10)
  }
  assert.equal((await registerAdminLoginAttempt(collection, '192.0.2.2', 10)).allowed, true)
})

test('Vercel이 제공하는 유효한 단일 IP만 키에 사용한다', () => {
  const requestHeaders = new Headers({
    'x-vercel-forwarded-for': '2001:0db8:0:0:0:0:0:1',
    'x-forwarded-for': '192.0.2.1',
    'x-real-ip': '192.0.2.2',
  })
  assert.equal(getAdminLoginAddress(requestHeaders, false), 'unknown')
  assert.equal(getAdminLoginAddress(requestHeaders, true), '2001:db8::1')
  requestHeaders.set('x-vercel-forwarded-for', '192.0.2.1, 192.0.2.2')
  assert.equal(getAdminLoginAddress(requestHeaders, true), 'unknown')
  requestHeaders.delete('x-vercel-forwarded-for')
  assert.equal(getAdminLoginAddress(requestHeaders, true), 'unknown')
})
