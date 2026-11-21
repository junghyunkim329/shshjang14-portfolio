import Link from 'next/link'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ExperienceBackButton } from '@/components/experience-back-button'
import { PortfolioImage } from '@/components/portfolio-image'
import { SiteFooter, SiteHeader } from '@/components/site-header'
import { hasAdminSession } from '@/lib/admin-auth'
import { getExperience, getExperiences } from '@/lib/experiences'
import { getExperienceTemplateLabel } from '@/lib/experience-templates'
import {
  buildExperienceMetadata,
  buildPageMetadata,
  getExperienceDetailImageClass,
  getExperienceImageAlt,
} from '@/lib/portfolio-presentation'

export async function generateStaticParams() {
  return (await getExperiences()).map(({ id }) => ({ id }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const experience = await getExperience(id)
  return experience
    ? buildExperienceMetadata(experience)
    : buildPageMetadata(
        '경험을 찾을 수 없음',
        '요청한 경험을 찾을 수 없습니다.',
        `/experience/${id}`,
      )
}

export default async function ExperienceDetail({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [experience, canEdit] = await Promise.all([
    getExperience(id),
    hasAdminSession(),
  ])
  if (!experience) notFound()
  return (
    <>
      <SiteHeader />
      <main className="article-page" id="top">
        <ExperienceBackButton />
        <header className="article-heading">
          <p>
            {getExperienceTemplateLabel(experience.template)} · {experience.date}
          </p>
          <h1>{experience.title}</h1>
          {canEdit && (
            <Link
              className="admin-secondary-button article-edit-button"
              href={`/admin?edit=${encodeURIComponent(experience.id)}`}
            >
              게시글 수정
            </Link>
          )}
        </header>
        <div className="article-image-frame">
          <PortfolioImage
            src={experience.image}
            alt={getExperienceImageAlt(experience.title)}
            className={getExperienceDetailImageClass(experience.image)}
            priority
            sizes="(max-width: 700px) calc(100vw - 40px), 720px"
          />
        </div>
        <div className="article-body">
          {experience.sections.slice(0).map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              <p>{section.body}</p>
            </section>
          ))}
          {/* {experience.sections.slice(2).map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              <p>{section.body}</p>
            </section>
          ))} */}
          {experience.attachments.length > 0 && (
            <section className="article-attachments">
              <h2>첨부 자료</h2>
              <div className="article-attachment-list">
                {experience.attachments.map((attachment, index) => {
                  const key = `${attachment.kind}-${attachment.url}-${index}`
                  if (attachment.kind === 'image') {
                    return (
                      <figure className="article-attachment-media" key={key}>
                        <img
                          src={attachment.url}
                          alt={attachment.title}
                          decoding="async"
                          loading="lazy"
                        />
                        <figcaption>{attachment.title}</figcaption>
                      </figure>
                    )
                  }
                  if (attachment.kind === 'video') {
                    return (
                      <figure className="article-attachment-media" key={key}>
                        <video
                          controls
                          playsInline
                          preload="metadata"
                          src={attachment.url}
                        >
                          브라우저가 동영상 재생을 지원하지 않습니다.
                        </video>
                        <figcaption>{attachment.title}</figcaption>
                      </figure>
                    )
                  }
                  return (
                    <a
                      className="article-attachment-link"
                      href={attachment.url}
                      key={key}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      <span>
                        {attachment.kind === 'pdf'
                          ? 'PDF'
                          : attachment.kind === 'presentation'
                            ? 'PPT'
                            : 'URL'}
                      </span>
                      <strong>{attachment.title}</strong>
                      <small>새 탭에서 보기 ↗</small>
                    </a>
                  )
                })}
              </div>
            </section>
          )}
          {experience.quote && <blockquote>“{experience.quote}”</blockquote>}
          {experience.referenceLink && (
            <a
              className="article-reference-link"
              href={experience.referenceLink}
              rel="noopener noreferrer"
              target="_blank"
            >
              참고 링크 보기 ↗
            </a>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
