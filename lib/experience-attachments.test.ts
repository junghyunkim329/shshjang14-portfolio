import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getDirectUploadRule,
  getDirectUploadRuleFromPathname,
  MAX_EXPERIENCE_MEDIA,
  normalizeExperienceAttachments,
  parseExperienceAttachments,
} from './experience-attachments.ts'

test('사진, GIF, MP4, WebM에 맞는 직접 업로드 규칙을 반환한다', () => {
  assert.deepEqual(getDirectUploadRule('image/jpeg'), {
    extension: 'jpg',
    kind: 'image',
    maximumSizeInBytes: 5 * 1024 * 1024,
  })
  assert.deepEqual(getDirectUploadRule('image/gif'), {
    extension: 'gif',
    kind: 'image',
    maximumSizeInBytes: 10 * 1024 * 1024,
  })
  assert.deepEqual(getDirectUploadRule('video/mp4'), {
    extension: 'mp4',
    kind: 'video',
    maximumSizeInBytes: 50 * 1024 * 1024,
  })
  assert.deepEqual(getDirectUploadRule('video/webm'), {
    extension: 'webm',
    kind: 'video',
    maximumSizeInBytes: 50 * 1024 * 1024,
  })
  assert.equal(getDirectUploadRule('application/pdf'), undefined)
  assert.deepEqual(
    getDirectUploadRuleFromPathname(
      'experience-media/123e4567-e89b-12d3-a456-426614174000.mp4',
    ),
    {
      contentType: 'video/mp4',
      extension: 'mp4',
      kind: 'video',
      maximumSizeInBytes: 50 * 1024 * 1024,
    },
  )
  assert.equal(
    getDirectUploadRuleFromPathname('experience-media/file.pdf'),
    undefined,
  )
})

test('기존 대표 링크를 참고 자료로 합치고 이미 있는 링크는 중복하지 않는다', () => {
  const url = 'https://github.com/example/project'
  const saved = [{ kind: 'link', title: '프로젝트 저장소', url }]
  assert.deepEqual(normalizeExperienceAttachments([], url), [{ kind: 'link', title: 'GitHub', url }])
  assert.deepEqual(normalizeExperienceAttachments(saved, url), saved)
  assert.deepEqual(normalizeExperienceAttachments(saved, 'javascript:alert(1)'), saved)
})

test('미디어 한도를 채워도 참고 링크를 저장하고 다시 읽을 수 있다', () => {
  const saved = [
    ...Array.from({ length: MAX_EXPERIENCE_MEDIA }, (_, index) => ({
      kind: 'image', title: `이미지 ${index}`, url: `https://example.com/${index}.jpg`,
    })),
    ...Array.from({ length: 12 }, (_, index) => ({
      kind: 'link', title: `자료 ${index}`, url: `https://example.com/${index}`,
    })),
  ]
  assert.deepEqual(
    parseExperienceAttachments(saved.map(({ kind }) => kind), saved.map(({ title }) => title), saved.map(({ url }) => url)),
    saved,
  )
  const merged = normalizeExperienceAttachments(saved, 'https://example.com/guide.pdf')
  assert.deepEqual(merged.slice(0, saved.length), saved)
  assert.deepEqual(merged.at(-1), { kind: 'pdf', title: 'PDF', url: 'https://example.com/guide.pdf' })
  assert.deepEqual(normalizeExperienceAttachments(merged), merged)
})

test('업로드 자료와 PDF, PPT 링크를 저장 가능한 첨부 자료로 만든다', () => {
  assert.deepEqual(
    parseExperienceAttachments(
      ['image', 'video', 'pdf', 'presentation'],
      ['화면', '시연 영상', '보고서', '발표자료'],
      [
        'https://example.com/screen.png',
        'https://example.com/demo.mp4',
        'https://drive.google.com/report',
        'https://drive.google.com/slides',
      ],
    ),
    [
      { kind: 'image', title: '화면', url: 'https://example.com/screen.png' },
      { kind: 'video', title: '시연 영상', url: 'https://example.com/demo.mp4' },
      { kind: 'pdf', title: '보고서', url: 'https://drive.google.com/report' },
      {
        kind: 'presentation',
        title: '발표자료',
        url: 'https://drive.google.com/slides',
      },
    ],
  )
})

test('일반 웹 URL을 링크 첨부 자료로 만든다', () => {
  assert.deepEqual(
    parseExperienceAttachments(
      ['link'],
      ['프로젝트 GitHub'],
      ['https://github.com/example/project'],
    ),
    [
      {
        kind: 'link',
        title: '프로젝트 GitHub',
        url: 'https://github.com/example/project',
      },
    ],
  )
})

test('첨부 자료의 개수, 종류, 제목, URL을 검증한다', () => {
  assert.equal(
    parseExperienceAttachments(['archive'], ['파일'], ['https://example.com']),
    '지원하지 않는 첨부 자료 형식입니다.',
  )
  assert.equal(
    parseExperienceAttachments(['pdf'], [''], ['https://example.com/report']),
    '첨부 자료 이름과 주소를 모두 입력해주세요.',
  )
  assert.equal(
    parseExperienceAttachments(['pdf'], ['보고서'], ['javascript:alert(1)']),
    '첨부 자료 주소는 https://로 시작해야 합니다.',
  )
  assert.equal(
    parseExperienceAttachments(['link'], ['링크'], ['http://example.com']),
    '첨부 자료 주소는 https://로 시작해야 합니다.',
  )
  assert.equal(
    parseExperienceAttachments(
      Array.from({ length: 11 }, () => 'image'),
      Array.from({ length: 11 }, (_, index) => `사진 ${index + 1}`),
      Array.from({ length: 11 }, (_, index) => `https://example.com/${index}.jpg`),
    ),
    '미디어는 최대 10개까지 등록할 수 있습니다.',
  )
})

test('기존 데이터나 잘못된 첨부 자료는 빈 목록 또는 유효한 항목으로 정규화한다', () => {
  assert.deepEqual(normalizeExperienceAttachments(undefined), [])
  assert.deepEqual(
    normalizeExperienceAttachments([
      { kind: 'pdf', title: '보고서', url: 'https://example.com/report' },
      { kind: 'archive', title: '압축 파일', url: 'https://example.com/file' },
      { kind: 'video', title: '', url: 'https://example.com/demo.mp4' },
    ]),
    [{ kind: 'pdf', title: '보고서', url: 'https://example.com/report' }],
  )
})
