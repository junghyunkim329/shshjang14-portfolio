import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowLeft } from 'lucide-react'
import { AdminLoginForm } from './admin-login-form'
import { FeaturedExperiencesForm } from './featured-experiences-form'
import { ExperienceEditor } from './experience-editor'
import { BackToTop } from '@/components/back-to-top'
import { adminExperienceHref } from '@/lib/admin-experience-navigation'
import { hasAdminSession, isAdminConfigured } from '@/lib/admin-auth'
import {
  getDatabaseExperiences,
  getHomepageFeaturedExperienceIds,
  type Experience,
} from '@/lib/experiences'
import { listPublicImagePaths } from '@/lib/public-images'
import { MAX_EXPERIENCE_TAG_LENGTH, rankExperienceTags } from '@/lib/experience-tags'
import { buildPageMetadata } from '@/lib/portfolio-presentation'

export const metadata: Metadata = {
  ...buildPageMetadata('관리자', '포트폴리오 경험 데이터를 관리합니다.', '/admin'),
  robots: { index: false, follow: false },
}

export const dynamic = 'force-dynamic'

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; new?: string; status?: string; q?: string | string[] }>
}) {
  if (!(await hasAdminSession())) {
    return (
      <main className="admin-page admin-login" id="top">
        <div className="admin-login-panel">
          <Link className="admin-text-button" href="/">
            <ArrowLeft size={14} aria-hidden="true" /> 포트폴리오로 돌아가기
          </Link>
          <h1>관리자 로그인</h1>
          <p className="admin-description">
            경험 데이터를 관리하려면 관리자 비밀번호를 입력하세요.
          </p>
          {!isAdminConfigured() && (
            <p className="admin-notice">
              서버 환경 변수 <code>ADMIN_PASSWORD</code>와{' '}
              <code>ADMIN_SESSION_SECRET</code>(32바이트 이상)을 설정해야 로그인할 수 있습니다.
            </p>
          )}
          <AdminLoginForm />
        </div>
      </main>
    )
  }

  const params = await searchParams
  const showEditor = params.new === '1' || Boolean(params.edit)
  const search = (Array.isArray(params.q) ? params.q[0] : params.q) ?? ''
  const listHref = adminExperienceHref(search)
  let experiences: Experience[] = []
  let featuredIds: string[] = []
  let availableImages: string[] = []
  let databaseNotice = ''
  if (!process.env.MONGODB_URI) {
    databaseNotice = '경험을 저장하려면 서버 환경 변수 MONGODB_URI를 설정해주세요.'
  } else {
    try {
      const [loadedExperiences, loadedFeaturedIds, publicImages] = await Promise.all([
        getDatabaseExperiences(),
        showEditor ? Promise.resolve([]) : getHomepageFeaturedExperienceIds(),
        showEditor ? listPublicImagePaths() : Promise.resolve([]),
      ])
      experiences = loadedExperiences
      featuredIds = loadedFeaturedIds
      availableImages = publicImages
    } catch (error) {
      console.error('Failed to load admin experiences:', error)
      databaseNotice = 'DB에서 경험을 불러오지 못했습니다. 연결 설정을 확인해주세요.'
    }
  }

  const selectedExperience = experiences.find((experience) => experience.id === params.edit) ?? null
  const selectedIds = featuredIds
    .filter((id) => experiences.some((experience) => experience.id === id && experience.published))
    .slice(0, 3)

  return (
    <main className={`admin-page ${showEditor ? 'admin-editor-page' : 'admin-dashboard'}`} id="top">
      <div className="admin-nav-bar" id="page-start" tabIndex={-1}>
        <nav aria-label="관리자 메뉴" className="admin-nav">
          <Link className="admin-nav-home" href={showEditor ? listHref : '/admin'}>관리자</Link>
          <div className="admin-nav-actions">
            <Link className="admin-text-button" href="/">
              <ArrowLeft size={14} aria-hidden="true" /> 홈
            </Link>
            <form action="/admin/logout" method="post">
              <button className="admin-text-button" type="submit">로그아웃</button>
            </form>
          </div>
        </nav>
      </div>
      {showEditor ? (
        <div className="admin-editor-shell">
          <header className="admin-editor-header">
            <h1>{params.edit ? '경험 수정' : '새 경험'}</h1>
            <p className="admin-description">
              포트폴리오의 경험 섹션에 표시될 정보를 입력하세요. 필수 항목을 모두 채워야 저장할 수 있습니다.
            </p>
          </header>
          {databaseNotice || (params.edit && !selectedExperience) ? (
            <>
              <p className="admin-notice" role="alert">
                {databaseNotice || '수정할 경험을 찾을 수 없습니다.'}
              </p>
              <Link className="admin-text-button" href={listHref}>
                <ArrowLeft size={14} aria-hidden="true" /> 목록으로
              </Link>
            </>
          ) : (
            <ExperienceEditor
              availableImages={availableImages}
              availableTags={rankExperienceTags(experiences)
                .filter((tag) => tag.length > 0 && tag.length <= MAX_EXPERIENCE_TAG_LENGTH && !tag.includes(','))}
              experience={selectedExperience}
              key={selectedExperience?.id ?? 'new-experience'}
              search={search}
            />
          )}
        </div>
      ) : (
        <div className="admin-dashboard-shell">
          {params.status === 'saved' && (
            <p className="admin-success-message" role="status">경험을 저장했습니다.</p>
          )}
          {params.status === 'deleted' && (
            <p className="admin-success-message" role="status">경험을 삭제했습니다.</p>
          )}
          <FeaturedExperiencesForm
            databaseNotice={databaseNotice}
            experiences={experiences.map(({ id, title, description, template, activityGroup, startDate, endDate, ongoing, published, date, tags }) => ({
              id, title, description, template, activityGroup, startDate, endDate, ongoing, published, date, tags,
            }))}
            selectedIds={selectedIds}
          />
          <BackToTop />
        </div>
      )}
    </main>
  )
}
