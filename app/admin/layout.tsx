import type { ReactNode } from 'react'
import { SiteHeader } from '@/components/site-header'
import './admin.css'

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin-layout">
      <SiteHeader />
      {children}
    </div>
  )
}
