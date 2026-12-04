'use client'

import Link from 'next/link'
import { ArrowDown, ArrowUp, Check, GripVertical, ImagePlus, Plus, X } from 'lucide-react'
import { uploadPresigned } from '@vercel/blob/client'
import { useActionState, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import { BackToTop } from '@/components/back-to-top'
import { adminExperienceHref } from '@/lib/admin-experience-navigation'
import { saveExperience, type AdminActionState } from './actions'
import type { Experience } from '@/lib/experiences'
import {
  createTemplateSections,
  EXPERIENCE_ACTIVITY_GROUPS,
  EXPERIENCE_TEMPLATE_IDS,
  EXPERIENCE_TEMPLATES,
  getExperienceActivityGroupLabel,
  shouldPreserveTemplateSections,
  type ExperienceTemplateId,
} from '@/lib/experience-templates'
import { toDateInputValue } from '@/lib/experience-dates'
import {
  getDirectUploadRule,
  isExperienceMedia,
  MAX_EXPERIENCE_MEDIA,
  type ExperienceAttachment,
} from '@/lib/experience-attachments'
import { getPositionedMedia, interleaveExperienceContent } from '@/lib/experience-content'
import { moveExperienceSection } from '@/lib/experience-sections'
import { MAX_EXPERIENCE_TAGS, splitExperienceTags } from '@/lib/experience-tags'
import { AdminSelect } from './admin-select'

const initialState: AdminActionState = {}
const maximumCoverImageSize = 5 * 1024 * 1024
const sectionLimit = 20
const initialSectionCount = 3
const mediaFileTypes = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm'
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
  label: getExperienceActivityGroupLabel(value),
}))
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
  search,
}: {
  availableImages: string[]
  availableTags: string[]
  experience: Experience | null
  search: string
}) {
  const [state, formAction, pending] = useActionState(
    saveExperience,
    initialState,
  )
  const [template, setTemplate] = useState<ExperienceTemplateId | null>(
    experience?.template ?? null,
  )
  const [activityGroup, setActivityGroup] = useState(experience?.activityGroup ?? null)
  const [blocks, setBlocks] = useState(() => interleaveExperienceContent(
    (experience?.sections ?? []).map(
      (section, index) => ({ ...section, key: `section-${index}` }),
    ),
    (experience?.attachments ?? []).filter(isExperienceMedia).map(createEditableAttachment),
  ))
  const [image, setImage] = useState(experience?.image ?? '')
  const [tagInput, setTagInput] = useState(experience?.tags.join(', ') ?? '')
  const [ongoing, setOngoing] = useState(experience?.ongoing === true)
  const [published, setPublished] = useState(experience?.published !== false)
  const coverSection = useRef<HTMLElement>(null)
  const mediaInput = useRef<HTMLInputElement>(null)
  const [referenceAttachments, setReferenceAttachments] = useState<EditableAttachment[]>(() =>
    (experience?.attachments ?? []).filter((attachment) => !isExperienceMedia(attachment)).map(createEditableAttachment),
  )
  const [uploading, setUploading] = useState(false)
  const [uploadingArea, setUploadingArea] = useState<
    'cover' | 'attachments' | null
  >(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadError, setUploadError] = useState('')
  const [attachmentUploadError, setAttachmentUploadError] = useState('')
  const router = useRouter()
  const draggedBlockKey = useRef<string | null>(null)
  const sections = blocks.flatMap((block) => block.kind === 'text' ? [block.section] : [])
  const mediaAttachments = getPositionedMedia(blocks)
  const attachments = [...mediaAttachments, ...referenceAttachments]

  useEffect(() => {
    if (state.success) router.push(adminExperienceHref(search, { status: 'saved' }))
  }, [router, search, state.success])

  function selectTemplate(nextTemplate: ExperienceTemplateId) {
    if (nextTemplate === template) return

    const defaultCount = experience ? undefined : initialSectionCount
    const preserveSections = template
      ? shouldPreserveTemplateSections(template, sections, defaultCount)
      : sections.length > 0
    setTemplate(nextTemplate)
    if (preserveSections) return

    const nextSections = createTemplateSections(nextTemplate).slice(0, defaultCount).map((section) => ({
      ...section,
      key: crypto.randomUUID(),
    }))
    setBlocks((current) => interleaveExperienceContent(nextSections, getPositionedMedia(current)))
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

  async function uploadAttachments(event: ChangeEvent<HTMLInputElement>, replacementKey?: string) {
    const input = event.currentTarget
    const files = Array.from(input.files ?? [])
    if (!files.length || uploading) return

    const remainingSlots = replacementKey ? 1 : MAX_EXPERIENCE_MEDIA - mediaAttachments.length
    if (files.length > remainingSlots) {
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
        setBlocks((current) => replacementKey
          ? current.map((block) => block.kind === 'media' && block.attachment.key === replacementKey
            ? { ...block, attachment: { ...block.attachment, kind: uploaded.kind, url: uploaded.url } }
            : block)
          : [...current, { kind: 'media', attachment: uploaded }],
        )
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
    setReferenceAttachments((current) => [
      ...current,
      createEditableAttachment({ ...referencePresets[0], url: '' }),
    ])
  }

  function updateAttachment(
    key: string,
    field: 'title' | 'url',
    value: string,
  ) {
    setReferenceAttachments((current) =>
      current.map((attachment) =>
        attachment.key === key
          ? { ...attachment, [field]: value }
          : attachment,
      ),
    )
  }

  function removeAttachment(key: string) {
    setReferenceAttachments((current) => current.filter((attachment) => attachment.key !== key))
  }

  function getBlockKey(block: (typeof blocks)[number]) {
    return block.kind === 'text' ? block.section.key : block.attachment.key
  }

  function updateSection(key: string, field: 'heading' | 'body', value: string) {
    setBlocks((current) => current.map((block) => block.kind === 'text' && block.section.key === key
      ? { ...block, section: { ...block.section, [field]: value } }
      : block,
    ))
  }

  function moveDraggedBlock(targetKey: string) {
    const sourceKey = draggedBlockKey.current
    draggedBlockKey.current = null
    if (!sourceKey || targetKey === sourceKey) return

    setBlocks((current) => {
      const source = current.findIndex((block) => getBlockKey(block) === sourceKey)
      const target = current.findIndex((block) => getBlockKey(block) === targetKey)
      if (source === -1 || target === -1) return current

      const reordered = [...current]
      reordered.splice(target, 0, ...reordered.splice(source, 1))
      return reordered
    })
  }

  const selectedTags = splitExperienceTags(tagInput)
  let contentNumber = 0
  let mediaNumber = 0
  const showCoverPreview = !availableImages.includes(image) &&
    (/^https:\/\/\S+$/i.test(image) || /^\/(?![/\\])\S+$/.test(image))

  return (
    <form className="admin-form experience-editor" action={formAction} onSubmit={(event) => {
      if (pending || uploading) {
        event.preventDefault()
        return
      }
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
          <input name="attachmentPosition" type="hidden" value={attachment.afterSection ?? ''} />
        </div>
      ))}

      <section className="admin-editor-section" aria-labelledby="admin-basic-title">
        <header>
          <h2 id="admin-basic-title">기본 정보</h2>
          <span className="admin-form-step" aria-label="4개 섹션 중 1번째">1 / 4</span>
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
            <AdminSelect
              id="admin-activity-group"
              name="activityGroup"
              onValueChange={setActivityGroup}
              options={activityOptions}
              required={!experience || Boolean(experience.activityGroup)}
              value={activityGroup}
            />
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
          <span className="admin-form-step" aria-label="4개 섹션 중 2번째">2 / 4</span>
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
          <span className="admin-form-step" aria-label="4개 섹션 중 3번째">3 / 4</span>
          <p>본문과 미디어를 추가하고, 손잡이를 끌거나 화살표를 눌러 순서를 바꿀 수 있습니다.</p>
        </header>
        <div className="admin-section-list">
          {blocks.map((block, index) => {
            const key = getBlockKey(block)
            const label = block.kind === 'text' ? `내용 ${++contentNumber}` : `미디어 ${++mediaNumber}`
            return (
              <div
                aria-label={label}
                className="admin-section-fieldset"
                key={key}
                onDragOver={(event) => {
                  if (draggedBlockKey.current) event.preventDefault()
                }}
                onDrop={(event) => {
                  if (!draggedBlockKey.current) return
                  event.preventDefault()
                  moveDraggedBlock(key)
                }}
                role="group"
              >
                <div className="admin-section-toolbar">
                  <span>
                    {blocks.length > 1 && (
                      <span
                        aria-hidden="true"
                        className="admin-drag-handle"
                        draggable
                        onDragEnd={() => { draggedBlockKey.current = null }}
                        onDragStart={(event) => {
                          draggedBlockKey.current = key
                          event.dataTransfer.effectAllowed = 'move'
                          event.dataTransfer.setData('text/plain', '')
                        }}
                      >
                        <GripVertical size={15} />
                      </span>
                    )}
                    {label}
                  </span>
                  <div className="admin-section-actions">
                    {blocks.length > 1 && (
                      <>
                        <button
                          aria-label={`${label} 위로 이동`}
                          className="admin-icon-button"
                          disabled={index === 0}
                          onClick={() => setBlocks((current) => moveExperienceSection(current, index, -1))}
                          type="button"
                        >
                          <ArrowUp size={16} aria-hidden="true" />
                        </button>
                        <button
                          aria-label={`${label} 아래로 이동`}
                          className="admin-icon-button"
                          disabled={index === blocks.length - 1}
                          onClick={() => setBlocks((current) => moveExperienceSection(current, index, 1))}
                          type="button"
                        >
                          <ArrowDown size={16} aria-hidden="true" />
                        </button>
                      </>
                    )}
                    {(block.kind === 'media' || sections.length > 1) && (
                      <button
                        aria-label={`${label} 삭제`}
                        className="admin-icon-button admin-row-delete"
                        disabled={block.kind === 'media' && uploading}
                        onClick={() => setBlocks((current) => current.filter((item) => getBlockKey(item) !== key))}
                        type="button"
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
                {block.kind === 'text' ? (
                  <>
                    <label>
                      소제목
                      <input
                        name="sectionHeading"
                        onChange={(event) => updateSection(key, 'heading', event.currentTarget.value)}
                        required
                        value={block.section.heading}
                      />
                    </label>
                    <label>
                      본문
                      <textarea
                        name="sectionBody"
                        onChange={(event) => updateSection(key, 'body', event.currentTarget.value)}
                        required
                        rows={3}
                        value={block.section.body}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <label className="admin-upload-zone admin-block-media">
                      {block.attachment.kind === 'image'
                        ? <img src={block.attachment.url} alt="" loading="lazy" />
                        : <video src={block.attachment.url} muted playsInline preload="metadata" />}
                      <input
                        accept={mediaFileTypes}
                        aria-label={`${label} 파일 교체`}
                        disabled={uploading}
                        onChange={(event) => uploadAttachments(event, key)}
                        type="file"
                      />
                    </label>
                    <label>
                      {block.attachment.kind === 'image' ? '이미지 설명' : '동영상 설명'}
                      <input
                        onChange={(event) => {
                          const title = event.currentTarget.value
                          setBlocks((current) => current.map((item) => item.kind === 'media' && item.attachment.key === key
                            ? { ...item, attachment: { ...item.attachment, title } }
                            : item,
                          ))
                        }}
                        required
                        value={block.attachment.title}
                      />
                    </label>
                  </>
                )}
              </div>
            )
          })}
          <div className="admin-content-add-actions">
            <button
              className="admin-secondary-button admin-add-section"
              disabled={sections.length >= sectionLimit}
              onClick={() => setBlocks((current) => [
                ...current,
                { kind: 'text', section: { heading: '', body: '', key: crypto.randomUUID() } },
              ])}
              type="button"
            >
              <Plus size={15} aria-hidden="true" /> 내용 추가
            </button>
            <button
              className="admin-secondary-button admin-add-section"
              disabled={uploading || mediaAttachments.length >= MAX_EXPERIENCE_MEDIA}
              onClick={() => mediaInput.current?.click()}
              type="button"
            >
              <ImagePlus size={15} aria-hidden="true" /> 미디어 추가
            </button>
          </div>
          <input
            accept={mediaFileTypes}
            aria-label="미디어 파일 선택"
            disabled={uploading || mediaAttachments.length >= MAX_EXPERIENCE_MEDIA}
            hidden
            multiple
            onChange={uploadAttachments}
            ref={mediaInput}
            type="file"
          />
          <p className="admin-field-hint">
            미디어 {mediaAttachments.length}/{MAX_EXPERIENCE_MEDIA}개 · 사진 5MB, GIF 10MB, MP4·WebM 50MB 이하
            {mediaAttachments.length > 0 && ' · 미리보기를 클릭하면 파일을 교체할 수 있습니다.'}
          </p>
          {uploadingArea === 'attachments' && (
            <span className="admin-field-hint" role="status">미디어 업로드 중... {uploadProgress}%</span>
          )}
          {attachmentUploadError && <p className="admin-image-upload-error" role="alert">{attachmentUploadError}</p>}
        </div>
      </section>

      <section className="admin-editor-section" aria-labelledby="admin-references-title">
        <header>
          <h2 id="admin-references-title">참고 자료</h2>
          <span className="admin-form-step" aria-label="4개 섹션 중 4번째">4 / 4</span>
          <p>GitHub · Notion · PPT · PDF를 고르거나 직접 입력으로 이름을 지정할 수 있습니다.</p>
        </header>
        {referenceAttachments.map((attachment, index) => {
          const preset = referencePresets.find(({ title, kind }) => title === attachment.title && kind === attachment.kind)
          return (
            <div className="admin-reference-row" key={attachment.key}>
              <div>
                <AdminSelect aria-label={`참고 자료 ${index + 1} 유형`} value={preset?.title ?? ''} options={referenceOptions} onValueChange={(value) => {
                  const choice = referencePresets.find(({ title }) => title === value)
                  setReferenceAttachments((current) => current.map((item) =>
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
        <BackToTop />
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
          <Link className="admin-secondary-button" href={adminExperienceHref(search)}>취소</Link>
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
