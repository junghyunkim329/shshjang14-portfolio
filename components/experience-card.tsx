import Link from 'next/link'
import { PortfolioImage } from '@/components/portfolio-image'
import type { Experience } from '@/lib/experiences'
import { getExperienceTemplateLabel } from '@/lib/experience-templates'
import {
  getExperienceCardImage,
  getExperienceImageAlt,
} from '@/lib/portfolio-presentation'

export function ExperienceCard({ experience }: { experience: Experience }) {
  return (
    <article className="experience-card">
      <Link
        className="experience-card-link"
        href={`/experience/${experience.id}`}
      >
        <div className="experience-card-image">
          <PortfolioImage
            src={getExperienceCardImage(experience.image)}
            alt={getExperienceImageAlt(experience.title)}
            className={
              experience.image === '/main.png'
                ? 'experience-card-image-cover'
                : undefined
            }
            sizes="(max-width: 700px) calc(100vw - 48px), (max-width: 1024px) 45vw, 366px"
          />
        </div>
        <div className="card-copy">
          <span className="experience-type-badge">
            {getExperienceTemplateLabel(experience.template)}
          </span>
          <h2>{experience.title}</h2>
          <p>{experience.description}</p>
          <span className="card-details-link">자세히 보기 →</span>
        </div>
      </Link>
    </article>
  )
}
