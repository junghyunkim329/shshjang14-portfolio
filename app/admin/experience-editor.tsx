'use client'

import Link from 'next/link'
import { ArrowDown, ArrowUp, Check, GripVertical, Plus, X } from 'lucide-react'
import { uploadPresigned } from '@vercel/blob/client'
import { useActionState, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import { saveExperience, type AdminActionState } from './actions'
import type { Experience } from '@/lib/experiences'
import {
  createTemplateSections,
  EXPERIENCE_ACTIVITY_GROUPS,
  EXPERIENCE_TEMPLATE_IDS,
  EXPERIENCE_TEMPLATES,
  shouldPreserveTemplateSections,
  type ExperienceTemplateId,
} from '@/lib/experience-templates'
import { toDateInputValue } from '@/lib/experience-dates'
import {
  getDirectUploadRule,
  isExperienceMedia,
  MAX_EXPERIENCE_MEDIA,
  type ExperienceAttachment,
  type ExperienceAttachmentKind,
} from '@/lib/experience-attachments'
import { moveExperienceSection } from '@/lib/experience-sections'
import { MAX_EXPERIENCE_TAGS, splitExperienceTags } from '@/lib/experience-tags'
import { AdminSelect } from './admin-select'

const initialState: AdminActionState = {}
const maximumCoverImageSize = 5 * 1024 * 1024
const sectionLimit = 20
const initialSectionCount = 3
const referencePresets = [
  { title: 'GitHub', kind: 'link' },
  { title: 'Notion', kind: 'link' },
  { title: 'PPT', kind: 'presentation' },
  { title: 'PDF', kind: 'pdf' },
] as const
const referenceOptions = [
  ...referencePresets.map(({ title }) => ({ value: title, label: title })),
  { value: '', label: '직접 입력' },
] as const
const templateOptions = EXPERIENCE_TEMPLATE_IDS.map((value) => ({ value, label: EXPERIENCE_TEMPLATES[value].label }))
const activityOptions = EXPERIENCE_ACTIVITY_GROUPS.map((value) => ({
  value,
  label: value === '교내' ? '대내' : value,
}))
const attachmentLabels: Record<ExperienceAttachmentKind, string> = {
  image: '사진/GIF',
  video: '동영상',
  pdf: 'PDF 링크',
  presentation: 'PPT 링크',
  link: 'URL 링크',
}

type EditableAttachment = ExperienceAttachment & { key: string }

function createEditableAttachment(
  attachment: ExperienceAttachment,
): EditableAttachment {
  return { ...attachment, key: crypto.randomUUID() }
}

export function ExperienceEditor({
  availableImages,
  availableTags,
  experience,
}: {
  availableImages: string[]
  availableTags: string[]
  experience: Experience | null
}) {
  const [state, formAction, pending] = useActionState(
    saveExperience,
    initialState,
  )
  const [template, setTemplate] = useState<ExperienceTemplateId>(
    experience?.template ?? 'project',
  )
  const [sections, setSections] = useState(
    (experience?.sections ?? createTemplateSections('project').slice(0, initialSectionCount)).map(
      (section, index) => ({ ...section, key: `section-${index}` }),
    ),
  )
  const [image, setImage] = useState(experience?.image ?? '')
  const [tagInput, setTagInput] = useState(experience?.tags.join(', ') ?? '')
  const [ongoing, setOngoing] = useState(experience?.ongoing === true)
  const [published, setPublished] = useState(experience?.published !== false)
  const coverSection = useRef<HTMLElement>(null)
  const [attachments, setAttachments] = useState<EditableAttachment[]>(() =>
    (experience?.attachments ?? []).map(createEditableAttachment),
  )
  const [uploading, setUploading] = useState(false)
  const [uploadingArea, setUploadingArea] = useState<
    'cover' | 'attachments' | null
  >(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadError, setUploadError] = useState('')
  const [attachmentUploadError, setAttachmentUploadError] = useState('')
  const router = useRouter()
  const draggedSectionKey = useRef<string | null>(null)

  useEffect(() => {
    if (state.success) router.push('/admin?status=saved')
  }, [router, state.success])

  function selectTemplate(nextTemplate: ExperienceTemplateId) {
    if (nextTemplate === template) return

    const defaultCount = experience ? undefined : initialSectionCount
    const preserveSections = shouldPreserveTemplateSections(template, sections, defaultCount)
    setTemplate(nextTemplate)
    if (preserveSections) return

    setSections(
      createTemplateSections(nextTemplate).slice(0, defaultCount).map((section) => ({
        ...section,
        key: crypto.randomUUID(),
      })),
    )
  }

  async function uploadCoverImage(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return

    const uploadRule = getDirectUploadRule(file.type)
    if (!uploadRule || uploadRule.kind !== 'image') {
      setUploadError('JPG, PNG, WebP, GIF 형식의 이미지 파일만 업로드할 수 있습니다.')
      input.value = ''
      return
    }
    if (file.size > maximumCoverImageSize) {
      setUploadError('이미지는 5MB 이하로 업로드해주세요.')
      input.value = ''
      return
    }

    setUploading(true)
    setUploadingArea('cover')
    setUploadError('')
    setUploadProgress(0)
    try {
      const blob = await uploadPresigned(
        `experience-images/${crypto.randomUUID()}.${uploadRule.extension}`,
        file,
        {
          access: 'public',
          handleUploadUrl: '/admin/api/upload',
          contentType: file.type,
          onUploadProgress: ({ percentage }) =>
            setUploadProgress(Math.round(percentage)),
        },
      )
      setImage(blob.url)
    } catch (error) {
      console.error('Failed to upload experience image:', error)
      setUploadError(
        '사진 업로드에 실패했습니다. Blob 저장소 설정과 연결을 확인해주세요.',
      )
    } finally {
      setUploading(false)
      setUploadingArea(null)
      input.value = ''
    }
  }

  async function uploadAttachments(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const files = Array.from(input.files ?? [])
    if (!files.length) return

    if (mediaAttachments.length + files.length > MAX_EXPERIENCE_MEDIA) {
      setAttachmentUploadError(
        `미디어는 최대 ${MAX_EXPERIENCE_MEDIA}개까지 등록할 수 있습니다.`,
      )
      input.value = ''
      return
    }

    const uploadItems = files.map((file) => ({
      file,
      rule: getDirectUploadRule(file.type),
    }))
    if (uploadItems.some(({ rule }) => !rule)) {
      setAttachmentUploadError(
        'JPG, PNG, WebP, GIF, MP4, WebM 파일만 직접 업로드할 수 있습니다.',
      )
      input.value = ''
      return
    }
    const oversized = uploadItems.find(
      ({ file, rule }) => rule && file.size > rule.maximumSizeInBytes,
    )
    if (oversized?.rule) {
      setAttachmentUploadError(
        `${oversized.file.name}의 크기가 제한을 초과했습니다. 사진은 5MB, GIF는 10MB, 동영상은 50MB 이하로 올려주세요.`,
      )
      input.value = ''
      return
    }

    setUploading(true)
    setUploadingArea('attachments')
    setAttachmentUploadError('')
    setUploadProgress(0)
    try {
      for (const [index, item] of uploadItems.entries()) {
        const rule = item.rule
        if (!rule) continue
        const blob = await uploadPresigned(
          `experience-media/${crypto.randomUUID()}.${rule.extension}`,
          item.file,
          {
            access: 'public',
            handleUploadUrl: '/admin/api/upload',
            contentType: item.file.type,
            onUploadProgress: ({ percentage }) =>
              setUploadProgress(
                Math.round(((index + percentage / 100) / files.length) * 100),
              ),
          },
        )
        const uploaded = createEditableAttachment({
          kind: rule.kind,
          title: item.file.name.replace(/\.[^.]+$/, ''),
          url: blob.url,
        })
        setAttachments((current) => [...current, uploaded])
      }
    } catch (error) {
      console.error('Failed to upload experience attachments:', error)
      setAttachmentUploadError(
        '첨부 파일 업로드에 실패했습니다. Blob 저장소 설정과 연결을 확인해주세요.',
      )
    } finally {
      setUploading(false)
      setUploadingArea(null)
      input.value = ''
    }
  }

  function addLinkAttachment() {
    setAttachments((current) => [
      ...current,
      createEditableAttachment({ ...referencePresets[0], url: '' }),
    ])
  }

  function updateAttachment(
    key: string,
    field: 'title' | 'url',
    value: string,
  ) {
    setAttachments((current) =>
      current.map((attachment) =>
        attachment.key === key
          ? { ...attachment, [field]: value }
          : attachment,
      ),
    )
  }

  function removeAttachment(key: string) {
    setAttachments((current) => current.filter((attachment) => attachment.key !== key))
  }

  function moveDraggedSection(targetKey: string) {
    const sourceKey = draggedSectionKey.current
    draggedSectionKey.current = null
    if (!sourceKey || targetKey === sourceKey) return

    setSections((current) => {
      const source = current.findIndex((section) => section.key === sourceKey)
      const target = current.findIndex((section) => section.key === targetKey)
      if (source === -1 || target === -1) return current

      const reordered = [...current]
      reordered.splice(target, 0, ...reordered.splice(source, 1))
      return reordered
    })
  }

  const mediaAttachments = attachments.filter(isExperienceMedia)
  const selectedTags = splitExperienceTags(tagInput)
  const referenceAttachments = attachments.filter((attachment) => !isExperienceMedia(attachment))
  const showCoverPreview = !availableImages.includes(image) &&
    (/^https:\/\/\S+$/i.test(image) || /^\/(?![/\\])\S+$/.test(image))

  return (
    <form className="admin-form experience-editor" action={formAction} onSubmit={(event) => {
      if (image.trim()) return
      event.preventDefault()
      setUploadError('대표 이미지를 선택해주세요.')
      coverSection.current?.focus()
    }}>
      {experience && <input name="originalId" type="hidden" value={experience.id} />}
      <input name="image" type="hidden" value={image} />
      <input name="published" type="hidden" value={published ? '1' : '0'} />
      {attachments.map((attachment) => (
        <div hidden key={attachment.key}>
          <input name="attachmentKind" type="hidden" value={attachment.kind} />
          <input name="attachmentTitle" type="hidden" value={attachment.title} />
          <input name="attachmentUrl" type="hidden" value={attachment.url} />
        </div>
      ))}

      <section className="admin-editor-section" aria-labelledby="admin-basic-title">
        <header>
          <h2 id="admin-basic-title">기본 정보</h2>
          <span className="admin-form-step" aria-label="5개 섹션 중 1번째">1 / 5</span>
          <p>포트폴리오 카드와 상세 페이지 상단에 표시됩니다.</p>
        </header>
        <div className="admin-form-grid">
          <label>
            <span>URL ID <RequiredMark /></span>
            <input defaultValue={experience?.id} name="id" placeholder="예: vehicle-security" required />
          </label>
          <label>
            <span>경험 제목 <RequiredMark /></span>
            <input defaultValue={experience?.title} name="title" required />
          </label>
          <label className="admin-field-wide">
            <span>한 줄 설명 <RequiredMark /></span>
            <input defaultValue={experience?.description?.replace(/[\r\n]+/g, ' ')} name="description" required />
          </label>
          <div className="admin-select-field">
            <label htmlFor="admin-activity-group"><span>활동 구분 {(!experience || experience.activityGroup) && <RequiredMark />}</span></label>
            <AdminSelect id="admin-activity-group" name="activityGroup" defaultValue={experience?.activityGroup ?? null} options={activityOptions} required={!experience || Boolean(experience.activityGroup)} />
          </div>
          <div className="admin-select-field">
            <label htmlFor="admin-experience-template"><span>경험 유형 <RequiredMark /></span></label>
            <AdminSelect id="admin-experience-template" name="template" onValueChange={(value) => { if (value) selectTemplate(value) }} options={templateOptions} value={template} required />
          </div>
          <label>
            <span>시작일 <RequiredMark /></span>
            <input
              defaultValue={toDateInputValue(experience?.startDate ?? experience?.date)}
              name="startDate"
              required
              type="date"
            />
          </label>
          <div className="admin-end-date">
            <label htmlFor="admin-end-date">종료일</label>
            <div>
              <input defaultValue={toDateInputValue(experience?.endDate)} disabled={ongoing} id="admin-end-date" name="endDate" type="date" />
              <label className="admin-ongoing">
                <input checked={ongoing} name="ongoing" onChange={(event) => setOngoing(event.currentTarget.checked)} type="checkbox" value="1" />
                  <span>현재 활동 중</span>
              </label>
            </div>
          </div>
          <div className="admin-tag-field admin-field-wide">
            <label>
              <span>태그 <RequiredMark /></span>
              <input name="tags" onChange={(event) => setTagInput(event.currentTarget.value)} placeholder="예: 정보 보안, 해킹" required value={tagInput} />
            </label>
            {availableTags.length > 0 && (
              <div aria-label="기존 태그 선택" className="admin-tag-options" role="group">
                {availableTags.map((tag) => {
                  const selected = selectedTags.includes(tag)
                  return (
                    <button
                      aria-pressed={selected}
                      disabled={!selected && selectedTags.length >= MAX_EXPERIENCE_TAGS}
                      key={tag}
                      onClick={() => setTagInput((current) => {
                        const tags = splitExperienceTags(current)
                        if (tags.includes(tag)) return tags.filter((item) => item !== tag).join(', ')
                        return tags.length >= MAX_EXPERIENCE_TAGS
                          ? current
                          : [...tags, tag].join(', ')
                      })}
                      type="button"
                    >
                      {tag}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="admin-editor-section" aria-labelledby="admin-cover-title" ref={coverSection} tabIndex={-1}>
        <header>
          <h2 id="admin-cover-title">미디어</h2>
          <span className="admin-form-step" aria-label="5개 섹션 중 2번째">2 / 5</span>
          <p>목록 카드의 썸네일과 상세 페이지 상단에 표시됩니다.</p>
        </header>
        <p className="admin-cover-label">대표 이미지 <RequiredMark /></p>
        <div className="admin-cover-field">
          {availableImages.length > 0 && (
            <fieldset className="admin-public-image-picker">
              <legend>기존 이미지에서 선택</legend>
              <div className="admin-public-image-grid">
                {availableImages.map((imagePath) => (
                  <button
                    aria-label={`${imagePath} 대표 이미지로 선택`}
                    aria-pressed={image === imagePath}
                    className="admin-public-image-option"
                    key={imagePath}
                    onClick={() => setImage(imagePath)}
                    type="button"
                  >
                    <span className="admin-image-tile">
                      <img alt="" loading="lazy" src={imagePath} />
                      {image === imagePath && <Check className="admin-image-check" size={18} aria-hidden="true" />}
                    </span>
                    <span title={imagePath}>{imagePath}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <label className="admin-upload-zone">
            <span>
              이미지를 드래그하거나 클릭해 업로드하세요
              <small>5MB 이하의 JPG, PNG, WebP, GIF</small>
            </span>
            <input
              accept="image/jpeg,image/png,image/webp,image/gif"
              aria-label="대표 이미지 파일 업로드"
              disabled={uploading}
              onChange={uploadCoverImage}
              type="file"
            />
          </label>
          {uploadingArea === 'cover' && (
            <span className="admin-field-hint" role="status">대표 이미지 업로드 중... {uploadProgress}%</span>
          )}
          {uploadError && <span className="admin-image-upload-error" role="alert">{uploadError}</span>}
          {showCoverPreview && (
            <img className="admin-image-preview" src={image} alt="경험 사진 미리보기" referrerPolicy="no-referrer" />
          )}
        </div>
      </section>

      <section className="admin-editor-section" aria-labelledby="admin-content-title">
        <header>
          <h2 id="admin-content-title">경험 내용</h2>
          <span className="admin-form-step" aria-label="5개 섹션 중 3번째">3 / 5</span>
          <p>소제목과 본문을 입력하고, 손잡이를 끌거나 화살표를 눌러 순서를 바꿀 수 있습니다.</p>
        </header>
        <div className="admin-section-list">
          {sections.map((section, index) => (
            <div
              aria-label={`내용 ${index + 1}`}
              className="admin-section-fieldset"
              key={section.key}
              onDragOver={(event) => {
                if (draggedSectionKey.current) event.preventDefault()
              }}
              onDrop={(event) => {
                if (!draggedSectionKey.current) return
                event.preventDefault()
                moveDraggedSection(section.key)
              }}
              role="group"
            >
              <div className="admin-section-toolbar">
                <span>
                  {sections.length > 1 && (
                    <span
                      aria-hidden="true"
                      className="admin-drag-handle"
                      draggable
                      onDragEnd={() => { draggedSectionKey.current = null }}
                      onDragStart={(event) => {
                        draggedSectionKey.current = section.key
                        event.dataTransfer.effectAllowed = 'move'
                        event.dataTransfer.setData('text/plain', '')
                      }}
                    >
                      <GripVertical size={15} />
                    </span>
                  )}
                  내용 {index + 1}
                </span>
                {sections.length > 1 && (
                  <div className="admin-section-actions">
                    <button
                      aria-label={`내용 ${index + 1} 위로 이동`}
                      className="admin-icon-button"
                      disabled={index === 0}
                      onClick={() => setSections((current) => moveExperienceSection(current, index, -1))}
                      type="button"
                    >
                      <ArrowUp size={16} aria-hidden="true" />
                    </button>
                    <button
                      aria-label={`내용 ${index + 1} 아래로 이동`}
                      className="admin-icon-button"
                      disabled={index === sections.length - 1}
                      onClick={() => setSections((current) => moveExperienceSection(current, index, 1))}
                      type="button"
                    >
                      <ArrowDown size={16} aria-hidden="true" />
                    </button>
                    <button
                      aria-label={`내용 ${index + 1} 삭제`}
                      className="admin-icon-button admin-row-delete"
                      onClick={() => setSections((current) => current.filter((item) => item.key !== section.key))}
                      type="button"
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
              <label>
                소제목
                <input
                  name="sectionHeading"
                  onChange={(event) => {
                    const heading = event.currentTarget.value
                    setSections((current) =>
                      current.map((item) => item.key === section.key ? { ...item, heading } : item),
                    )
                  }}
                  required
                  value={section.heading}
                />
              </label>
              <label>
                본문
                <textarea
                  name="sectionBody"
                  onChange={(event) => {
                    const body = event.currentTarget.value
                    setSections((current) =>
                      current.map((item) => item.key === section.key ? { ...item, body } : item),
                    )
                  }}
                  required
                  rows={3}
                  value={section.body}
                />
              </label>
            </div>
          ))}
          <button
            className="admin-secondary-button admin-add-section"
            disabled={sections.length >= sectionLimit}
            onClick={() => setSections((current) => [
              ...current,
              { heading: '', body: '', key: crypto.randomUUID() },
            ])}
            type="button"
          >
            <Plus size={15} aria-hidden="true" /> 내용 추가
          </button>
        </div>
      </section>

      <section className="admin-editor-section" aria-labelledby="admin-media-title">
        <header>
          <h2 id="admin-media-title">미디어</h2>
          <span className="admin-form-step" aria-label="5개 섹션 중 4번째">4 / 5</span>
          <p>여러 파일을 한 번에 선택할 수 있습니다. 사진 5MB, GIF 10MB, MP4·WebM 동영상 50MB 이하만 가능합니다.</p>
        </header>
        <p className="admin-field-hint">{mediaAttachments.length} / {MAX_EXPERIENCE_MEDIA}</p>
        <input
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
          aria-label="미디어 파일 선택"
          disabled={uploading || mediaAttachments.length >= MAX_EXPERIENCE_MEDIA}
          multiple
          onChange={uploadAttachments}
          type="file"
        />
        {uploadingArea === 'attachments' && (
          <span className="admin-field-hint" role="status">첨부 파일 업로드 중... {uploadProgress}%</span>
        )}
        {attachmentUploadError && <p className="admin-image-upload-error" role="alert">{attachmentUploadError}</p>}
        {mediaAttachments.map((attachment, index) => (
          <div className="admin-media-row" key={attachment.key}>
            {attachment.kind === 'image' && <img src={attachment.url} alt="" />}
            {attachment.kind === 'video' && <video src={attachment.url} muted preload="metadata" />}
            <label>
              미디어 {index + 1} 이름
              <input
                onChange={(event) => updateAttachment(attachment.key, 'title', event.currentTarget.value)}
                required
                value={attachment.title}
              />
            </label>
            <button
              aria-label={`${attachmentLabels[attachment.kind]} ${index + 1} 삭제`}
              className="admin-icon-button admin-row-delete"
              onClick={() => removeAttachment(attachment.key)}
              type="button"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ))}
      </section>

      <section className="admin-editor-section" aria-labelledby="admin-references-title">
        <header>
          <h2 id="admin-references-title">참고 자료</h2>
          <span className="admin-form-step" aria-label="5개 섹션 중 5번째">5 / 5</span>
          <p>GitHub · Notion · PPT · PDF를 고르거나 직접 입력으로 이름을 지정할 수 있습니다.</p>
        </header>
        {referenceAttachments.map((attachment, index) => {
          const preset = referencePresets.find(({ title, kind }) => title === attachment.title && kind === attachment.kind)
          return (
            <div className="admin-reference-row" key={attachment.key}>
              <div>
                <AdminSelect aria-label={`참고 자료 ${index + 1} 유형`} value={preset?.title ?? ''} options={referenceOptions} onValueChange={(value) => {
                  const choice = referencePresets.find(({ title }) => title === value)
                  setAttachments((current) => current.map((item) =>
                    item.key === attachment.key ? { ...item, ...(choice ?? { title: '' }) } : item,
                  ))
                }} />
              </div>
              {!preset && (
                <input
                  aria-label={`참고 자료 ${index + 1} 이름`}
                  className="admin-reference-name"
                  onChange={(event) => updateAttachment(attachment.key, 'title', event.currentTarget.value)}
                  placeholder="자료 이름"
                  required
                  value={attachment.title}
                />
              )}
              <input
                aria-label={`참고 자료 ${index + 1} URL`}
                onChange={(event) => updateAttachment(attachment.key, 'url', event.currentTarget.value)}
                placeholder="https://..."
                required
                type="url"
                value={attachment.url}
              />
              <button
                aria-label={`참고 자료 ${index + 1} 삭제`}
                className="admin-icon-button admin-row-delete"
                onClick={() => removeAttachment(attachment.key)}
                type="button"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          )
        })}
        <button
          className="admin-secondary-button admin-add-section"
          disabled={uploading}
          onClick={addLinkAttachment}
          type="button"
        >
          <Plus size={14} aria-hidden="true" /> 참고 자료 추가
        </button>
      </section>

      <footer className="admin-editor-footer">
        {state.error && <p className="admin-form-message" role="alert">{state.error}</p>}
        <div className="admin-editor-actions">
          <button
            aria-checked={published}
            aria-label="게시 여부"
            className="admin-publish-switch"
            disabled={pending}
            onClick={() => setPublished((current) => !current)}
            role="switch"
            type="button"
          >
            <span aria-hidden="true" className="admin-publish-track" />
            {published ? '게시' : '비공개'}
          </button>
          <Link className="admin-secondary-button" href="/admin">취소</Link>
          <button className="admin-primary-button" disabled={pending || uploading} type="submit">
            {uploading ? '파일 업로드 중...' : pending ? '저장 중...' : '경험 저장'}
          </button>
        </div>
      </footer>
    </form>
  )
}

function RequiredMark() {
  return <span className="admin-required" aria-hidden="true">필수</span>
}
