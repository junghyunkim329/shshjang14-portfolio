'use client'

import { useMemo, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { ExperienceRows } from '@/components/experience-rows'
import { rankExperienceTags } from '@/lib/experience-tags'
import { formatExperienceTypeLabel } from '@/lib/experience-templates'
import type { Experience } from '@/lib/experiences'

const POPULAR_TAG_COUNT = 7

export function ExperienceList({ experiences }: { experiences: Experience[] }) {
  const [query, setQuery] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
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
        formatExperienceTypeLabel(experience.template, experience.activityGroup),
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
        <div className="experience-search">
          <Search size={20} aria-hidden="true" />
          <input
            aria-label="경험 검색"
            type="search"
            placeholder="경험, 유형, 태그 검색"
            ref={searchInput}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button
            aria-label="검색어 지우기"
            className="experience-search-clear"
            disabled={!query}
            onClick={() => {
              setQuery('')
              searchInput.current?.focus()
            }}
            type="button"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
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
        <ExperienceRows experiences={filteredExperiences} />
      ) : (
        <p className="experience-empty">검색 결과가 없습니다.</p>
      )}
    </>
  )
}
