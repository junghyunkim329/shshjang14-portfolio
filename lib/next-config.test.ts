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

test('개발용 CSP 예외는 운영 응답에 적용되지 않는다', async () => {
  const environmentVariables: NodeJS.Dict<string> = process.env
  const originalNodeEnv = environmentVariables.NODE_ENV
  const getHeaders = nextConfig.headers
  assert.ok(getHeaders)

  try {
    for (const environment of ['development', 'production']) {
      environmentVariables.NODE_ENV = environment
      const rules: Awaited<ReturnType<typeof getHeaders>> = await getHeaders()
      const policy: string | undefined = rules
        .find(({ source }) => source === '/(.*)')
        ?.headers.find(({ key }) => key === 'Content-Security-Policy')?.value
      assert.ok(policy)
      assert.equal(policy.includes("'unsafe-eval'"), environment === 'development')
      assert.equal(policy.includes('upgrade-insecure-requests'), environment === 'production')
    }
  } finally {
    if (originalNodeEnv === undefined) delete environmentVariables.NODE_ENV
    else environmentVariables.NODE_ENV = originalNodeEnv
  }
})

test('Vercel Blob 업로드 API는 관리자 화면의 CSP에서만 허용한다', async () => {
  const getHeaders = nextConfig.headers
  assert.ok(getHeaders)
  const rules = await getHeaders()
  const getPolicy = (source: string) => rules.find((rule) => rule.source === source)
    ?.headers.find(({ key }) => key === 'Content-Security-Policy')?.value
  const uploadEndpoint = 'https://vercel.com/api/blob/'

  assert.ok(getPolicy('/admin')?.split('; ').find((directive) => directive.startsWith('connect-src '))
    ?.split(' ').includes(uploadEndpoint))
  assert.ok(!getPolicy('/(.*)')?.includes(uploadEndpoint))
})
