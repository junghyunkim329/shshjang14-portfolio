import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import {
  buildPageMetadata,
  getMetadataBase,
  SITE_DESCRIPTION,
  SITE_NAME,
} from '@/lib/portfolio-presentation'

export const metadata: Metadata = {
  ...buildPageMetadata(SITE_NAME, SITE_DESCRIPTION, '/'),
  metadataBase: getMetadataBase(process.env),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  icons: {
    icon: '/favicon.ico',
  },
}
export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#FDFCFB',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>
        {children}
        {process.env.VERCEL_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
