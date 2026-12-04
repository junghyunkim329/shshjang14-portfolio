export const ADMIN_SESSION_COOKIE_NAME = 'portfolio-admin-session'
export const ADMIN_SESSION_DURATION_SECONDS = 60 * 60 * 12
export const ADMIN_LOGIN_ATTEMPT_LIMIT = 5
export const ADMIN_LOGIN_WINDOW_SECONDS = 15 * 60

export function getAdminLoginAttemptState(
  attemptCount: number,
  retryAfterSeconds: number,
  limit = ADMIN_LOGIN_ATTEMPT_LIMIT,
) {
  const allowed = attemptCount <= limit
  return {
    allowed,
    retryAfterSeconds: allowed ? 0 : Math.max(1, retryAfterSeconds),
  }
}

function getAdminSessionCookieOptions(secure: boolean, path: string) {
  return {
    httpOnly: true,
    secure,
    sameSite: 'lax' as const,
    path,
  }
}

export function createAdminSessionCookie(value: string, secure: boolean) {
  return {
    name: ADMIN_SESSION_COOKIE_NAME,
    value,
    options: {
      ...getAdminSessionCookieOptions(secure, '/'),
      maxAge: ADMIN_SESSION_DURATION_SECONDS,
    },
  }
}

export function expireAdminSessionCookie(secure: boolean, path = '/') {
  return {
    name: ADMIN_SESSION_COOKIE_NAME,
    value: '',
    options: {
      ...getAdminSessionCookieOptions(secure, path),
      maxAge: 0,
    },
  }
}
