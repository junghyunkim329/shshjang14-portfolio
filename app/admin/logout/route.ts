import { NextResponse } from 'next/server'
import { deleteAdminSession } from '@/lib/admin-auth'
import { expireAdminSessionCookie } from '@/lib/admin-session-cookie'

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  const fetchSite = request.headers.get('sec-fetch-site')
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || request.headers.get('host') || new URL(request.url).host
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== host ||
    (fetchSite && fetchSite !== 'same-origin')
  ) {
    return new Response(null, { status: 403 })
  }

  try {
    await deleteAdminSession()
  } catch (error) {
    console.error('Failed to revoke admin session:', error)
    return new Response('로그아웃에 실패했습니다. 잠시 후 다시 시도해주세요.', {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }

  const headers = new Headers({ 'Cache-Control': 'no-store', Location: '/' })
  const secure = process.env.NODE_ENV === 'production'
  // Next's cookie store deduplicates by name, so append each path independently.
  for (const path of ['/', '/admin']) {
    const cookie = expireAdminSessionCookie(secure, path)
    const cookieResponse = new NextResponse()
    cookieResponse.cookies.set(cookie.name, cookie.value, cookie.options)
    for (const value of cookieResponse.headers.getSetCookie()) {
      headers.append('Set-Cookie', value)
    }
  }

  return new Response(null, { headers, status: 303 })
}
