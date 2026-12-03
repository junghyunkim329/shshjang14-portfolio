'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ArrowUpRight, Search } from 'lucide-react'
import { PortfolioImage } from '@/components/portfolio-image'
import { isValidDateInput } from '@/lib/experience-dates'
import { rankExperienceTags } from '@/lib/experience-tags'
import { getExperienceTemplateLabel } from '@/lib/experience-templates'
import type { Experience } from '@/lib/experiences'
import {
  getExperienceCardImage,
  getExperienceImageAlt,
} from '@/lib/portfolio-presentation'

const POPULAR_TAG_COUNT = 7

function formatExperienceMonths({ date, startDate, endDate }: Experience) {
  if (!startDate || !isValidDateInput(startDate)) return date

  const startMonth = startDate.slice(0, 7).replace('-', '.')
  if (!endDate) return startMonth
  if (!isValidDateInput(endDate)) return date

  const endMonth = endDate.slice(0, 7).replace('-', '.')
  return startMonth === endMonth ? startMonth : `${startMonth} – ${endMonth}`
}

export function ExperienceList({ experiences }: { experiences: Experience[] }) {
  const [query, setQuery] = useState('')
  const [selectedTag, setSelectedTag] = useState('전체')
  const [showAllTags, setShowAllTags] = useState(false)

  const rankedTags = useMemo(
    () => rankExperienceTags(experiences),
    [experiences],
  )
  const popularTags = rankedTags.slice(0, POPULAR_TAG_COUNT)
  const visibleTags = showAllTags
    ? rankedTags
    : selectedTag !== '전체' && !popularTags.includes(selectedTag)
      ? [...popularTags, selectedTag]
      : popularTags
  const hiddenTagCount = Math.max(0, rankedTags.length - POPULAR_TAG_COUNT)
  const filteredExperiences = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()

    return experiences.filter((experience) => {
      const matchesTag =
        selectedTag === '전체' || experience.tags.includes(selectedTag)
      const searchableText = [
        experience.title,
        experience.description,
        experience.date,
        ...experience.tags,
      ]
        .join(' ')
        .toLocaleLowerCase()
      return matchesTag && searchableText.includes(normalizedQuery)
    })
  }, [experiences, query, selectedTag])

  return (
    <>
      <section className="experience-controls" aria-label="경험 검색 및 필터">
        <label className="experience-search">
          <Search size={20} aria-hidden="true" />
          <span className="sr-only">경험 검색</span>
          <input
            type="search"
            placeholder="경험이나 태그를 검색해보세요"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div
          id="experience-tag-options"
          className="experience-filters"
          aria-label="태그로 필터"
        >
          <button
            type="button"
            className={`experience-filter-option ${selectedTag === '전체' ? 'active' : ''}`}
            aria-pressed={selectedTag === '전체'}
            onClick={() => setSelectedTag('전체')}
          >
            전체
          </button>
          {visibleTags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={`experience-filter-option ${selectedTag === tag ? 'active' : ''}`}
              aria-pressed={selectedTag === tag}
              onClick={() => setSelectedTag(tag)}
            >
              {tag}
            </button>
          ))}
          {hiddenTagCount > 0 ? (
            <button
              type="button"
              className="experience-filter-toggle"
              aria-expanded={showAllTags}
              aria-controls="experience-tag-options"
              onClick={() => setShowAllTags((current) => !current)}
            >
              {showAllTags ? '접기' : `더보기 +${hiddenTagCount}`}
            </button>
          ) : null}
        </div>
      </section>
      <p className="experience-result-count" aria-live="polite">
        {filteredExperiences.length}개의 경험
      </p>
      {filteredExperiences.length ? (
        <ul className="experience-rows" aria-label="경험 목록" role="list">
          {filteredExperiences.map((experience) => (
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
                      {getExperienceTemplateLabel(experience.template)}
                    </span>
                    {experience.date && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span title={experience.date}>{formatExperienceMonths(experience)}</span>
                      </>
                    )}
                  </div>
                  <h2>{experience.title}</h2>
                  {experience.description && <p>{experience.description}</p>}
                </div>
                <span className="experience-row-arrow" aria-hidden="true">
                  <ArrowUpRight size={18} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="experience-empty">검색 결과가 없습니다.</p>
      )}
    </>
  )
}
