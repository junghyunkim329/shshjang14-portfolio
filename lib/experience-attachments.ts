export const MAX_EXPERIENCE_MEDIA = 10

export const EXPERIENCE_ATTACHMENT_KINDS = [
  'image',
  'video',
  'pdf',
  'presentation',
  'link',
] as const

export type ExperienceAttachmentKind =
  (typeof EXPERIENCE_ATTACHMENT_KINDS)[number]

export type ExperienceAttachment = {
  kind: ExperienceAttachmentKind
  title: string
  url: string
  afterSection?: number
}

export function isExperienceMedia({ kind }: Pick<ExperienceAttachment, 'kind'>) {
  return kind === 'image' || kind === 'video'
}

type DirectUploadRule = {
  extension: string
  kind: Extract<ExperienceAttachmentKind, 'image' | 'video'>
  maximumSizeInBytes: number
}

const directUploadRules: Record<string, DirectUploadRule> = {
  'image/jpeg': {
    extension: 'jpg',
    kind: 'image',
    maximumSizeInBytes: 5 * 1024 * 1024,
  },
  'image/png': {
    extension: 'png',
    kind: 'image',
    maximumSizeInBytes: 5 * 1024 * 1024,
  },
  'image/webp': {
    extension: 'webp',
    kind: 'image',
    maximumSizeInBytes: 5 * 1024 * 1024,
  },
  'image/gif': {
    extension: 'gif',
    kind: 'image',
    maximumSizeInBytes: 10 * 1024 * 1024,
  },
  'video/mp4': {
    extension: 'mp4',
    kind: 'video',
    maximumSizeInBytes: 50 * 1024 * 1024,
  },
  'video/webm': {
    extension: 'webm',
    kind: 'video',
    maximumSizeInBytes: 50 * 1024 * 1024,
  },
}

export const DIRECT_UPLOAD_CONTENT_TYPES = Object.keys(directUploadRules)

export function getDirectUploadRule(contentType: string) {
  return directUploadRules[contentType]
}

export function getDirectUploadRuleFromPathname(pathname: string) {
  const extension = pathname.split('.').pop()?.toLowerCase()
  if (!extension) return undefined

  const entry = Object.entries(directUploadRules).find(
    ([, rule]) => rule.extension === extension,
  )
  if (!entry) return undefined

  const [contentType, rule] = entry
  return { contentType, ...rule }
}

function isAttachmentKind(value: string): value is ExperienceAttachmentKind {
  return EXPERIENCE_ATTACHMENT_KINDS.some((kind) => kind === value)
}

function isHttpsUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:'
  } catch {
    return false
  }
}

export function parseExperienceAttachments(
  kinds: unknown[],
  titles: unknown[],
  urls: unknown[],
  positions: unknown[] = [],
  sectionCount = 0,
): ExperienceAttachment[] | string {
  if (kinds.length !== titles.length || kinds.length !== urls.length ||
      (positions.length !== 0 && kinds.length !== positions.length)) {
    return '첨부 자료 정보가 올바르지 않습니다.'
  }
  const attachments: ExperienceAttachment[] = []
  let mediaCount = 0
  for (let index = 0; index < kinds.length; index += 1) {
    const rawKind = kinds[index]
    const rawTitle = titles[index]
    const rawUrl = urls[index]
    const kind = typeof rawKind === 'string' ? rawKind.trim() : ''
    const title = typeof rawTitle === 'string' ? rawTitle.trim() : ''
    const url = typeof rawUrl === 'string' ? rawUrl.trim() : ''

    if (!isAttachmentKind(kind)) {
      return '지원하지 않는 첨부 자료 형식입니다.'
    }
    if (!title || !url) {
      return '첨부 자료 이름과 주소를 모두 입력해주세요.'
    }
    if (!isHttpsUrl(url)) {
      return '첨부 자료 주소는 https://로 시작해야 합니다.'
    }

    const attachment: ExperienceAttachment = { kind, title, url }
    const position = positions[index]
    if (position !== undefined && position !== '') {
      if (!isExperienceMedia(attachment) || typeof position !== 'string' ||
          !/^\d+$/.test(position) || Number(position) > sectionCount) {
        return '미디어 위치가 올바르지 않습니다.'
      }
      attachment.afterSection = Number(position)
    }
    if (isExperienceMedia(attachment)) {
      mediaCount += 1
      if (mediaCount > MAX_EXPERIENCE_MEDIA) {
        return `미디어는 최대 ${MAX_EXPERIENCE_MEDIA}개까지 등록할 수 있습니다.`
      }
    }
    attachments.push(attachment)
  }

  return attachments
}

export function normalizeExperienceAttachments(
  value: unknown,
  referenceLink?: string,
): ExperienceAttachment[] {
  const attachments = (Array.isArray(value) ? value : [])
    .flatMap((item) => {
      if (!item || typeof item !== 'object') return []
      const candidate = item as Record<string, unknown>
      const parsed = parseExperienceAttachments(
        [candidate.kind],
        [candidate.title],
        [candidate.url],
      )
      if (typeof parsed === 'string') return []
      const [attachment] = parsed
      const position = candidate.afterSection
      if (isExperienceMedia(attachment) && typeof position === 'number' &&
          Number.isSafeInteger(position) && position >= 0) {
        attachment.afterSection = position
      }
      return [attachment]
    })

  const legacyReference = getLegacyReferenceAttachment(referenceLink)
  if (
    legacyReference &&
    !attachments.some((attachment) => new URL(attachment.url).href === new URL(legacyReference.url).href)
  ) {
    attachments.push(legacyReference)
  }
  return attachments
}

export function getLegacyReferenceAttachment(referenceLink?: string): ExperienceAttachment | null {
  const url = referenceLink?.trim()
  if (!url || !isHttpsUrl(url)) return null

  const { hostname, pathname } = new URL(url)
  if (pathname.toLowerCase().endsWith('.pdf')) return { kind: 'pdf', title: 'PDF', url }
  if (hostname === 'github.com') return { kind: 'link', title: 'GitHub', url }
  if (hostname === 'notion.so' || hostname.endsWith('.notion.so') || hostname.endsWith('.notion.site')) {
    return { kind: 'link', title: 'Notion', url }
  }
  return { kind: 'link', title: hostname, url }
}
