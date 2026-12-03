import type { ReactNode } from 'react'
import './admin.css'

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#top">본문으로 건너뛰기</a>
      {children}
    </>
  )
}
