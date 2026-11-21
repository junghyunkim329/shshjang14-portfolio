import type { Metadata } from 'next'

export const SITE_NAME = '오늘의 기록'
export const SITE_DESCRIPTION =
  '정보보호학전공 김정현의 프로젝트와 활동 경험을 기록합니다.'

const JEANNE_DARC_GIF =
  'https://kim-s-flame.vercel.app/assets/Jeanne-dArc.gif'
const JEANNE_DARC_POSTER = '/jeanne-darc-poster-v2.png'

type ExperiencePresentation = {
  id?: string
  title: string
  description: string
  image: string
}

function getSocialTitle(title: string) {
  return title === SITE_NAME ? title : `${title} | ${SITE_NAME}`
}

export function getExperienceCardImage(src: string) {
  return src === JEANNE_DARC_GIF ? JEANNE_DARC_POSTER : src
}

export function getExperienceImageAlt(title: string) {
  return `${title} 대표 이미지`
}

export function getExperienceDetailImageClass(src: string) {
  return src === '/main.png' ? 'article-image-cover' : undefined
}

export function buildPageMetadata(
  title: string,
  description: string,
  canonicalPath: string,
  image = '/main.png',
): Metadata {
  const socialTitle = getSocialTitle(title)
  return {
    title,
    description,
    alternates: { canonical: canonicalPath },
    openGraph: {
      title: socialTitle,
      description,
      type: 'website',
      locale: 'ko_KR',
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description,
      images: [image],
    },
  }
}

export function buildExperienceMetadata(
  experience: ExperiencePresentation,
): Metadata {
  const image = getExperienceCardImage(experience.image)
  return {
    ...buildPageMetadata(
      experience.title,
      experience.description,
      `/experience/${experience.id ?? ''}`,
      image,
    ),
    openGraph: {
      title: getSocialTitle(experience.title),
      description: experience.description,
      type: 'article',
      locale: 'ko_KR',
      images: [image],
    },
  }
}

export function getMetadataBase(
  env: Record<string, string | undefined>,
) {
  const rawUrl =
    env.NEXT_PUBLIC_SITE_URL ?? env.VERCEL_PROJECT_PRODUCTION_URL
  if (!rawUrl) return undefined

  const url = rawUrl.includes('://') ? rawUrl : `https://${rawUrl}`
  try {
    const parsed = new URL(url)
    return parsed.hostname.includes('.') ? parsed : undefined
  } catch {
    return undefined
  }
}
