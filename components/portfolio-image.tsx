import Image from 'next/image'

type PortfolioImageProps = {
  alt: string
  className?: string
  priority?: boolean
  sizes: string
  src: string
}

function canUseImageOptimization(src: string) {
  if (src.split('?')[0]?.toLowerCase().endsWith('.gif')) return false
  if (src.startsWith('/') && !src.startsWith('//')) return true
  try {
    const { hostname, protocol } = new URL(src)
    return (
      protocol === 'https:' &&
      (hostname.endsWith('.public.blob.vercel-storage.com') ||
        hostname === 'kim-s-flame.vercel.app')
    )
  } catch {
    return false
  }
}

export function PortfolioImage({
  alt,
  className,
  priority = false,
  sizes,
  src,
}: PortfolioImageProps) {
  if (canUseImageOptimization(src)) {
    return (
      <Image
        alt={alt}
        className={className}
        fill
        priority={priority}
        sizes={sizes}
        src={src}
      />
    )
  }

  return (
    <img
      alt={alt}
      className={className}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      loading={priority ? 'eager' : 'lazy'}
      src={src}
    />
  )
}
