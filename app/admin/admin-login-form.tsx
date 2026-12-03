'use client'

import { useActionState } from 'react'
import { loginAdmin, type AdminActionState } from './actions'

const initialState: AdminActionState = {}

export function AdminLoginForm() {
  const [state, formAction, pending] = useActionState(loginAdmin, initialState)

  return (
    <form className="admin-form admin-login-form" action={formAction}>
      <div className="admin-password-field">
        <label htmlFor="admin-password">관리자 비밀번호</label>
        <input
          autoComplete="current-password"
          id="admin-password"
          name="password"
          placeholder="비밀번호를 입력하세요"
          required
          type="password"
        />
      </div>
      {state.error && (
        <p className="admin-form-message" role="alert">{state.error}</p>
      )}
      <button className="admin-primary-button" disabled={pending} type="submit">
        {pending ? '확인 중...' : '로그인'}
      </button>
    </form>
  )
}
