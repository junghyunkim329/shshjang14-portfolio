import { PenLine } from 'lucide-react'
import Link from 'next/link'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ExperienceBackButton } from '@/components/experience-back-button'
import { PortfolioImage } from '@/components/portfolio-image'
import { SiteFooter, SiteHeader } from '@/components/site-header'
import { hasAdminSession } from '@/lib/admin-auth'
import { isExperienceMedia, type ExperienceAttachment } from '@/lib/experience-attachments'
import { interleaveExperienceContent } from '@/lib/experience-content'
import { getExperience } from '@/lib/experiences'
import { formatExperienceTypeLabel } from '@/lib/experience-templates'
import {
  buildExperienceMetadata,
  buildPageMetadata,
  getExperienceDetailImageClass,
  getExperienceImageAlt,
} from '@/lib/portfolio-presentation'

export const dynamic = 'force-dynamic'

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

  const inlineMedia = experience.attachments.filter(isInlineMedia)
  const content = interleaveExperienceContent(experience.sections, inlineMedia)
  const attachments = experience.attachments.filter((attachment) => !isInlineMedia(attachment))
  return (
    <>
      <SiteHeader />
      <main className="article-page" id="top">
        <ExperienceBackButton />
        <header className="article-heading">
          <p>
            {formatExperienceTypeLabel(experience.template, experience.activityGroup)} · {experience.date}
          </p>
          <h1>{experience.title}</h1>
          {experience.description && (
            <p className="article-description">{experience.description}</p>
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
          {content.map((block, index) => block.kind === 'text' ? (
            <section key={index}>
              <h2>{block.section.heading}</h2>
              <p>{block.section.body}</p>
            </section>
          ) : (
            <ArticleMedia attachment={block.attachment} inline key={index} />
          ))}
          {attachments.length > 0 && (
            <section className="article-attachments">
              <h2>첨부 자료</h2>
              <div className="article-attachment-list">
                {attachments.map((attachment, index) => {
                  const key = `${attachment.kind}-${attachment.url}-${index}`
                  if (isExperienceMedia(attachment)) return <ArticleMedia attachment={attachment} key={key} />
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
        </div>
        {canEdit && (
          <Link
            aria-label="게시글 수정"
            className="article-edit-button"
            href={`/admin?edit=${encodeURIComponent(experience.id)}`}
          >
            <PenLine aria-hidden="true" size={20} />
          </Link>
        )}
      </main>
      <SiteFooter />
    </>
  )
}


function isInlineMedia(attachment: ExperienceAttachment) {
  return isExperienceMedia(attachment) && attachment.afterSection !== undefined
}

function ArticleMedia({ attachment, inline = false }: { attachment: ExperienceAttachment; inline?: boolean }) {
  return (
    <figure className={inline ? 'article-attachment-media article-inline-media' : 'article-attachment-media'}>
      {attachment.kind === 'image' ? (
        <img
          src={attachment.url}
          alt={attachment.title}
          decoding="async"
          loading="lazy"
        />
      ) : (
        <video controls playsInline preload="metadata" src={attachment.url}>
          브라우저가 동영상 재생을 지원하지 않습니다.
        </video>
      )}
      <figcaption>{attachment.title}</figcaption>
    </figure>
  )
}
