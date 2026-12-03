import { NextResponse } from 'next/server'
import { expireAdminSessionCookie } from '@/lib/admin-session-cookie'

export function POST(request: Request) {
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

  const headers = new Headers({ 'Cache-Control': 'no-store', Location: '/admin' })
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
