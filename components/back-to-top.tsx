'use client'

import { ArrowUp } from 'lucide-react'
import { useEffect, useState } from 'react'

export function BackToTop() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    function updateVisibility() {
      setVisible(window.scrollY > 0)
    }

    window.addEventListener('scroll', updateVisibility, { passive: true })
    updateVisibility()
    return () => window.removeEventListener('scroll', updateVisibility)
  }, [])

  return (
    <a
      className="back-to-top"
      href="#page-start"
      aria-hidden={!visible}
      aria-label="맨 위로 이동"
      data-visible={visible}
      tabIndex={visible ? undefined : -1}
    >
      <ArrowUp size={20} aria-hidden="true" />
    </a>
  )
}
