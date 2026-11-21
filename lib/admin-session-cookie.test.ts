import assert from 'node:assert/strict'
import test from 'node:test'
import * as adminSession from './admin-session-cookie.ts'

const { createAdminSessionCookie, expireAdminSessionCookie } = adminSession

test('관리자 로그인 쿠키는 공개 게시글 페이지에서도 사용할 수 있다', () => {
  const created = createAdminSessionCookie('signed-token', false)

  assert.equal(created.options.path, '/')
})

test('로그아웃 쿠키는 현재 및 기존 경로에서 즉시 만료된다', () => {
  const expired = expireAdminSessionCookie(false)
  const expiredLegacy = expireAdminSessionCookie(false, '/admin')

  assert.equal(expired.options.path, '/')
  assert.equal(expired.options.maxAge, 0)
  assert.equal(expired.value, '')
  assert.equal(expiredLegacy.options.path, '/admin')
  assert.equal(expiredLegacy.options.maxAge, 0)
  assert.equal(expiredLegacy.value, '')
})

test('운영 환경의 생성·만료 쿠키에는 모두 secure 속성이 적용된다', () => {
  assert.equal(createAdminSessionCookie('signed-token', true).options.secure, true)
  assert.equal(expireAdminSessionCookie(true).options.secure, true)
})

test('관리자 로그인은 한 구간에서 5회까지만 허용한다', () => {
  assert.equal(typeof adminSession.getAdminLoginAttemptState, 'function')
  const getAdminLoginAttemptState = adminSession.getAdminLoginAttemptState!

  assert.deepEqual(getAdminLoginAttemptState(5, 120), {
    allowed: true,
    retryAfterSeconds: 0,
  })
  assert.deepEqual(getAdminLoginAttemptState(6, 120), {
    allowed: false,
    retryAfterSeconds: 120,
  })
})
