import assert from 'node:assert/strict'
import test from 'node:test'
import nextConfig from '../next.config.mjs'

test('모든 경로에 기본 보안 헤더를 적용한다', async () => {
  assert.equal(nextConfig.poweredByHeader, false)
  const getHeaders = nextConfig.headers
  assert.ok(getHeaders)

  const rules = await getHeaders()
  const allRoutes = rules.find((rule) => rule.source === '/(.*)')
  assert.ok(allRoutes)

  const names = new Set(allRoutes.headers.map(({ key }) => key.toLowerCase()))
  for (const required of [
    'content-security-policy',
    'referrer-policy',
    'permissions-policy',
    'strict-transport-security',
    'x-content-type-options',
    'x-frame-options',
  ]) {
    assert.ok(names.has(required), `missing ${required}`)
  }

  const contentSecurityPolicy = allRoutes.headers.find(
    ({ key }) => key.toLowerCase() === 'content-security-policy',
  )
  assert.match(
    contentSecurityPolicy?.value ?? '',
    /connect-src 'self' https:\/\/\*\.blob\.vercel-storage\.com/,
  )
})
