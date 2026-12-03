'use client'

import { Eye, EyeOff } from 'lucide-react'
import { useActionState, useState } from 'react'
import { loginAdmin, type AdminActionState } from './actions'

const initialState: AdminActionState = {}

export function AdminLoginForm() {
  const [state, formAction, pending] = useActionState(loginAdmin, initialState)
  const [visible, setVisible] = useState(false)

  return (
    <form className="admin-form admin-login-form" action={formAction}>
      <div className="admin-password-field">
        <label htmlFor="admin-password">관리자 비밀번호</label>
        <div className="admin-password-input">
          <input
            autoComplete="current-password"
            id="admin-password"
            name="password"
            placeholder="비밀번호를 입력하세요"
            required
            type={visible ? 'text' : 'password'}
          />
          <button
            aria-label={visible ? '비밀번호 숨기기' : '비밀번호 표시'}
            className="admin-icon-button"
            onClick={() => setVisible((current) => !current)}
            type="button"
          >
            {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          </button>
        </div>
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
