import { ExperienceCard } from '@/components/experience-card'
import { PortfolioImage } from '@/components/portfolio-image'
import { SiteFooter, SiteHeader } from '@/components/site-header'
import {
  getExperiences,
  getHomepageFeaturedExperienceIds,
} from '@/lib/experiences'
import { selectHomepageExperiences } from '@/lib/homepage-experiences'
import {
  buildPageMetadata,
  SITE_DESCRIPTION,
  SITE_NAME,
} from '@/lib/portfolio-presentation'

export const metadata: Metadata = buildPageMetadata(
  SITE_NAME,
  SITE_DESCRIPTION,
  '/',
)

export default async function Home() {
  const [allExperiences, featuredIds] = await Promise.all([
    getExperiences(),
    getHomepageFeaturedExperienceIds(),
  ])
  const experiences = selectHomepageExperiences(allExperiences, featuredIds)
  return (
    <>
      <SiteHeader />
      <main className="home-page" id="top">
        <section className="about">
          <h1>About me</h1>
          <div className="intro">
            <div className="intro-image-frame">
              <PortfolioImage
                src="/main.png"
                alt="오늘의 기록을 상징하는 캐릭터"
                priority
                sizes="(max-width: 1024px) 90vw, 58vw"
              />
            </div>
            <div>
              <h2>Introduction</h2>
              <p>
                중부대학교 정보보호학전공에 재학중인 김정현입니다
                <br />
                웹개발부터 시스템 해킹까지 공부하였으며
                <br />
                현재는 차량 보안 솔루션 개발 공부를 하고 있습니다
              </p>
            </div>
          </div>
        </section>
        <section className="interests resume" aria-label="주요 활동">
          <div className="resume-content">
            <section className="resume-group">
              <h2>수상</h2>
              <ul>
                <li>2025년도 조선 해운 빅데이터 활용 아이디어 공모전 우수상</li>
              </ul>
            </section>
            <section className="resume-group">
              <h2>자격증</h2>
              <ul>
                <li>코딩능력마스터 2급(엔트리)</li>
                <li>네트워크관리사 2급</li>
              </ul>
            </section>
            <section className="resume-group">
              <h2>활동</h2>
              <ul>
                <li>
                  <a
                    href="https://www.facebook.com/HackingTeamSCP/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    중부대학교 정보보안 동아리 S.C.P 활동 중
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.facebook.com/groups/190003711036007?locale=ko_KR"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    2026 대학정보보호동아리 KUCIS 소속
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.instagram.com/cca_auth/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    전국사이버보안동아리연합 CCA 소속
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.instagram.com/incognito.conference/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    대학생 보안 컨퍼런스 INC0GNITO 소속
                  </a>
                </li>
                <li>
                  <a
                    href="https://hspace.io/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    보안 커뮤니티 HSPACE 소속
                  </a>
                </li>
                <li>
                  <a
                    href="https://likelion.university/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    멋쟁이사자처럼 대학 13기 아기사자 수료
                  </a>
                </li>
              </ul>
            </section>
            <section className="resume-group">
              <h2>경력</h2>
              <ul>
                <li>2026 S.C.P 홍보부장</li>
                <li>2026 INCOGNITO FESTIVAL 릴레이 프로젝트 발표</li>
                <li>2026 제7회 JBU-CTF 문제 출제 및 운영</li>
                <li>2026 OWASP KOREA DAY 커뮤니티 세션 발표</li>
              </ul>
            </section>
          </div>
          <h2 className="resume-projects-title">주요 프로젝트</h2>
          {experiences.length ? (
            <div className="card-grid">
              {experiences.map((experience) => (
                <ExperienceCard key={experience.id} experience={experience} />
              ))}
            </div>
          ) : (
            <p className="experience-empty">아직 등록된 경험이 없습니다.</p>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  )
}
import type { Metadata } from 'next'
