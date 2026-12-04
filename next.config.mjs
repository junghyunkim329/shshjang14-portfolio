/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: ['127.0.0.1'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.public.blob.vercel-storage.com',
      },
      {
        protocol: 'https',
        hostname: 'kim-s-flame.vercel.app',
      },
    ],
  },
  async headers() {
    const connectSources = "connect-src 'self' https://*.blob.vercel-storage.com"
    const contentSecurityPolicy = (connectSrc) => [
      "default-src 'self'",
      "base-uri 'self'",
      connectSrc,
      "font-src 'self' data:",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "img-src 'self' data: blob: https:",
      "media-src 'self' blob: https:",
      "object-src 'none'",
      "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''),
      "style-src 'self' 'unsafe-inline'",
      ...(process.env.NODE_ENV === 'development' ? [] : ['upgrade-insecure-requests']),
    ].join('; ')

    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: contentSecurityPolicy(connectSources),
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), geolocation=(), microphone=()',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
      {
        source: '/admin',
        headers: [{
          key: 'Content-Security-Policy',
          value: contentSecurityPolicy(`${connectSources} https://vercel.com/api/blob/`),
        }],
      },
    ]
  },
}

export default nextConfig
