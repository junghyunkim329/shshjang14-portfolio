import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildExperienceMetadata,
  buildPageMetadata,
  getMetadataBase,
  getExperienceCardImage,
  getExperienceDetailImageClass,
  getExperienceImageAlt,
} from './portfolio-presentation.ts'

test('경험 목록의 대용량 GIF는 정적 포스터를 사용한다', () => {
  assert.equal(
    getExperienceCardImage(
      'https://kim-s-flame.vercel.app/assets/Jeanne-dArc.gif',
    ),
    '/jeanne-darc-poster-v2.png',
  )
  assert.equal(getExperienceCardImage('/main.png'), '/main.png')
})

test('경험 대표 이미지는 제목에서 이해 가능한 대체텍스트를 만든다', () => {
  assert.equal(
    getExperienceImageAlt('차고연구실'),
    '차고연구실 대표 이미지',
  )
})

test('경험 상세의 main.png는 프레임을 채우도록 자른다', () => {
  assert.equal(getExperienceDetailImageClass('/main.png'), 'article-image-cover')
})

test('경험 상세의 main.png 외 이미지는 원본 전체를 보여준다', () => {
  assert.equal(getExperienceDetailImageClass('/SCP.png'), undefined)
})

test('일반 페이지 메타데이터는 고유 제목과 공유 정보를 함께 만든다', () => {
  const metadata = buildPageMetadata(
    'Experience',
    '프로젝트와 활동 경험을 모아봅니다.',
    '/experience',
  )

  assert.equal(metadata.title, 'Experience')
  assert.equal(metadata.description, '프로젝트와 활동 경험을 모아봅니다.')
  assert.deepEqual(metadata.openGraph, {
    title: 'Experience | 오늘의 기록',
    description: '프로젝트와 활동 경험을 모아봅니다.',
    type: 'website',
    locale: 'ko_KR',
    images: ['/main.png'],
  })
  assert.deepEqual(metadata.twitter, {
    card: 'summary_large_image',
    title: 'Experience | 오늘의 기록',
    description: '프로젝트와 활동 경험을 모아봅니다.',
    images: ['/main.png'],
  })
  assert.deepEqual(metadata.alternates, { canonical: '/experience' })
})

test('경험 상세 메타데이터는 경험 제목, 설명, 카드 이미지를 사용한다', () => {
  const metadata = buildExperienceMetadata({
    id: 'jeanne-darc',
    title: '잔다르크 게임 제작',
    description: '게임 제작 경험을 정리했습니다.',
    image: 'https://kim-s-flame.vercel.app/assets/Jeanne-dArc.gif',
  })

  assert.equal(metadata.title, '잔다르크 게임 제작')
  assert.equal(metadata.description, '게임 제작 경험을 정리했습니다.')
  assert.deepEqual(metadata.openGraph, {
    title: '잔다르크 게임 제작 | 오늘의 기록',
    description: '게임 제작 경험을 정리했습니다.',
    type: 'article',
    locale: 'ko_KR',
    images: ['/jeanne-darc-poster-v2.png'],
  })
  assert.deepEqual(metadata.alternates, {
    canonical: '/experience/jeanne-darc',
  })
})

test('배포 주소는 명시된 사이트 주소나 Vercel 운영 주소에서만 만든다', () => {
  assert.equal(
    getMetadataBase({ NEXT_PUBLIC_SITE_URL: 'https://portfolio.example' })?.href,
    'https://portfolio.example/',
  )
  assert.equal(
    getMetadataBase({ VERCEL_PROJECT_PRODUCTION_URL: 'portfolio.vercel.app' })
      ?.href,
    'https://portfolio.vercel.app/',
  )
  assert.equal(getMetadataBase({ NEXT_PUBLIC_SITE_URL: 'not a url' }), undefined)
})
