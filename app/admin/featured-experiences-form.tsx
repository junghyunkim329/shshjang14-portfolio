'use client'

import { Plus, Search, X } from 'lucide-react'
import Link from 'next/link'
import { useActionState, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { adminExperienceHref } from '@/lib/admin-experience-navigation'
import type { Experience } from '@/lib/experiences'
import { formatExperienceTypeLabel } from '@/lib/experience-templates'
import { saveFeaturedExperiences, type AdminActionState } from './actions'
import { DeleteExperienceForm } from './delete-experience-form'

const initialState: AdminActionState = {}
const featuredLimit = 3

type ExperienceRow = Pick<Experience, 'id' | 'title' | 'description' | 'template' | 'activityGroup' | 'startDate' | 'endDate' | 'ongoing' | 'published' | 'date' | 'tags'>

export function FeaturedExperiencesForm({
  databaseNotice,
  experiences,
  selectedIds,
}: {
  databaseNotice: string
  experiences: ExperienceRow[]
  selectedIds: string[]
}) {
  const [state, formAction, pending] = useActionState(saveFeaturedExperiences, initialState)
  const [draftIds, setDraftIds] = useState<string[] | null>(null)
  const search = useSearchParams().get('q') ?? ''
  const searchInput = useRef<HTMLInputElement>(null)
  const router = useRouter()

  useEffect(() => {
    if (state.success) router.refresh()
  }, [router, state])

  function setSearch(value: string) {
    const url = new URL(window.location.href)
    if (value) {
      url.searchParams.set('q', value)
    } else {
      url.searchParams.delete('q')
    }
    window.history.replaceState(null, '', url)
  }

  const selected = (draftIds ?? selectedIds)
    .filter((id) => experiences.some((experience) => experience.id === id && experience.published))
  const dirty = selected.length !== selectedIds.length ||
    selected.some((id, index) => id !== selectedIds[index])
  const query = search.trim().normalize().toLowerCase()
  const visible = experiences.filter((experience) =>
    [
      experience.title,
      experience.description,
      formatExperienceTypeLabel(experience.template, experience.activityGroup),
      ...experience.tags,
    ]
      .some((text) => text?.normalize().toLowerCase().includes(query)),
  )

  return (
    <>
      <header className="admin-title-row">
        <h1>경험 관리</h1>
        {!databaseNotice && (
          <Link className="admin-primary-button" href={adminExperienceHref(search, { new: '1' })}>
            <Plus size={15} aria-hidden="true" /> 경험 추가
          </Link>
        )}
      </header>
      {databaseNotice ? (
        <p className="admin-notice" role="alert">{databaseNotice}</p>
      ) : (
        <>
          <dl className="admin-metrics">
            <div><dt>게시 중</dt><dd>{experiences.filter((experience) => experience.published).length}/{experiences.length}</dd></div>
            <div><dt>홈 표시</dt><dd>{selected.length}/{featuredLimit}</dd></div>
          </dl>
          <section aria-label="등록된 경험" className="admin-list">
            <div className="admin-list-search">
              <div className="admin-search-field">
                <Search size={16} aria-hidden="true" />
                <input
                  aria-label="경험 검색"
                  onChange={(event) => setSearch(event.currentTarget.value)}
                  placeholder="검색"
                  ref={searchInput}
                  type="search"
                  value={search}
                />
                <button
                  aria-label="검색어 지우기"
                  className="admin-search-clear"
                  disabled={!search}
                  onClick={() => {
                    setSearch('')
                    searchInput.current?.focus()
                  }}
                  type="button"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
            <table className="admin-table" role="table" aria-label="경험 목록">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col"><span className="sr-only">경험</span></th>
                  <th role="columnheader" scope="col">기간</th>
                  <th role="columnheader" scope="col">유형</th>
                  <th role="columnheader" scope="col">상태</th>
                  <th role="columnheader" scope="col" className="admin-home-column">홈</th>
                  <th role="columnheader" scope="col">관리</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {visible.map((experience) => {
                  const isSelected = selected.includes(experience.id)
                  return (
                    <tr key={experience.id} role="row">
                      <th className="admin-row-name" role="rowheader" scope="row">
                        <strong>{experience.title}</strong>
                        <span>{experience.description}</span>
                        {experience.tags.length > 0 && (
                          <ul aria-label="태그" className="admin-row-tags" role="list">
                            {experience.tags.map((tag) => <li key={tag}>{tag}</li>)}
                          </ul>
                        )}
                      </th>
                      <td className="admin-row-date" role="cell">
                        {experience.startDate
                          ? [experience.startDate, experience.ongoing ? '현재' : experience.endDate].filter(Boolean).join(' – ').replaceAll('-', '.')
                          : experience.date}
                      </td>
                      <td className="admin-row-type" role="cell">
                        {formatExperienceTypeLabel(experience.template, experience.activityGroup)}
                      </td>
                      <td className="admin-row-status" role="cell">
                        <span className="admin-published" data-private={!experience.published || undefined}>
                          {experience.published ? '게시됨' : '비공개'}
                        </span>
                      </td>
                      <td className="admin-home-column" role="cell">
                        <label className="admin-home-check">
                          <input
                            aria-label={`${experience.title} 홈에 표시`}
                            checked={isSelected}
                            disabled={!experience.published || pending || (!isSelected && selected.length >= featuredLimit)}
                            onChange={() => {
                              setDraftIds(isSelected
                                ? selected.filter((id) => id !== experience.id)
                                : [...selected, experience.id])
                            }}
                            type="checkbox"
                          />
                          <span className="admin-mobile-label" aria-hidden="true">홈 표시</span>
                        </label>
                      </td>
                      <td className="admin-management-column" role="cell">
                        <div className="admin-row-actions">
                          <Link
                            aria-label={`${experience.title} 수정`}
                            className="admin-text-button"
                            href={adminExperienceHref(search, { edit: experience.id })}
                          >
                            수정
                          </Link>
                          <DeleteExperienceForm id={experience.id} title={experience.title} />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {visible.length === 0 && (
              <p className="admin-empty">{query ? '검색 결과가 없습니다.' : '아직 등록된 경험이 없습니다.'}</p>
            )}
            <div className="admin-list-footer">
              <p aria-live="polite">{query ? `${visible.length}개 검색 결과` : `총 ${experiences.length}개의 항목`}</p>
              {experiences.length > 0 && (
                <form action={formAction}>
                  {selected.map((id) => (
                    <input key={id} name="featuredExperienceIds" type="hidden" value={id} />
                  ))}
                  <button
                    className="admin-secondary-button"
                    disabled={pending || !dirty}
                    type="submit"
                  >
                    {pending ? '저장 중...' : '홈 표시 저장'}
                  </button>
                </form>
              )}
            </div>
          </section>
          {state.error && <p className="admin-form-message" role="alert">{state.error}</p>}
          {state.success && !dirty && <p className="admin-success-message" role="status">홈 화면 표시 설정을 저장했습니다.</p>}
        </>
      )}
    </>
  )
}
