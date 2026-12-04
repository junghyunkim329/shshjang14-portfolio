import Link from 'next/link'
import { FaBookOpen, FaEnvelope, FaGithub } from 'react-icons/fa'
import { BackToTop } from '@/components/back-to-top'

export function SiteHeader() {
  return (
    <header className="site-header" id="page-start" tabIndex={-1}>
      <div className="site-container">
        <a className="skip-link" href="#top">
          본문으로 건너뛰기
        </a>
        <Link className="brand" href="/">
          오늘의 기록
        </Link>
        <nav aria-label="주요 메뉴">
          <Link href="/experience">Experience</Link>
          <a
            href="https://github.com/junghyunkim329"
            target="_blank"
            rel="noopener noreferrer"
          >
            Github
          </a>
          <a
            href="https://shshjang14.tistory.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Blog
          </a>
          <a href="mailto:shshjang14@gmail.com">Email</a>
        </nav>
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-container">
        <strong>Let&apos;s work together</strong>
        <div className="socials">
          <a
            href="https://github.com/junghyunkim329"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Github"
          >
            <FaGithub aria-hidden="true" />
          </a>
          <a
            href="https://shshjang14.tistory.com/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Blog"
          >
            <FaBookOpen aria-hidden="true" />
          </a>
          <a href="mailto:shshjang14@gmail.com" aria-label="Email">
            <FaEnvelope aria-hidden="true" />
          </a>
        </div>
      </div>
      <BackToTop />
    </footer>
  )
}
