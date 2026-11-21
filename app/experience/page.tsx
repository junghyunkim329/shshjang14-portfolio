import { ExperienceList } from '@/components/experience-list'
import { SiteFooter, SiteHeader } from '@/components/site-header'
import { getExperiences } from '@/lib/experiences'
import { buildPageMetadata } from '@/lib/portfolio-presentation'

export const metadata: Metadata = buildPageMetadata(
  'Experience',
  '프로젝트, 공모전, 활동과 학습 경험을 모아봅니다.',
  '/experience',
)

export default async function ExperiencePage() {
  const experiences = await getExperiences()
  return (
    <>
      <SiteHeader />
      <main className="experience-page" id="top">
        <h1>Experience</h1>

        <ExperienceList experiences={experiences} />
      </main>
      <SiteFooter />
    </>
  )
}
import type { Metadata } from 'next'
