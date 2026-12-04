import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { PortfolioImage } from '@/components/portfolio-image'
import { isValidDateInput } from '@/lib/experience-dates'
import { formatExperienceTypeLabel } from '@/lib/experience-templates'
import type { Experience } from '@/lib/experiences'
import {
  getExperienceCardImage,
  getExperienceImageAlt,
} from '@/lib/portfolio-presentation'

function formatExperienceMonths({ date, startDate, endDate }: Experience) {
  if (!startDate || !isValidDateInput(startDate)) return date

  const startMonth = startDate.slice(0, 7).replace('-', '.')
  if (!endDate) return startMonth
  if (!isValidDateInput(endDate)) return date

  const endMonth = endDate.slice(0, 7).replace('-', '.')
  return startMonth === endMonth ? startMonth : `${startMonth} – ${endMonth}`
}

export function ExperienceRows({
  experiences,
  titleElement: Title = 'h2',
}: {
  experiences: Experience[]
  titleElement?: 'h2' | 'h3'
}) {
  return (
    <ul className="experience-rows" aria-label="경험 목록" role="list">
      {experiences.map((experience) => (
        <li key={experience.id}>
          <Link
            className="experience-row"
            href={`/experience/${encodeURIComponent(experience.id)}`}
          >
            <div className="experience-row-thumbnail">
              {experience.image && (
                <PortfolioImage
                  src={getExperienceCardImage(experience.image)}
                  alt={getExperienceImageAlt(experience.title)}
                  className={experience.image === '/main.png' ? 'is-cover' : undefined}
                  sizes="(max-width: 700px) 56px, 80px"
                />
              )}
            </div>
            <div className="experience-row-copy">
              <div className="experience-row-meta">
                <span className="experience-row-type">
                  {formatExperienceTypeLabel(experience.template, experience.activityGroup)}
                </span>
                {experience.date && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span title={experience.date}>{formatExperienceMonths(experience)}</span>
                  </>
                )}
              </div>
              <Title className="experience-row-title">{experience.title}</Title>
              {experience.description && <p>{experience.description}</p>}
            </div>
            <span className="experience-row-arrow" aria-hidden="true">
              <ArrowUpRight size={18} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
