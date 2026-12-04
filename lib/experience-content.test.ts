import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeExperienceAttachments, parseExperienceAttachments } from './experience-attachments.ts'
import { getPositionedMedia, interleaveExperienceContent } from './experience-content.ts'

test('저장한 미디어 위치를 읽어 본문 사이에 같은 순서로 배치한다', () => {
  const attachments = parseExperienceAttachments(
    ['image', 'video', 'link', 'image'],
    ['첫 사진', '영상', '참고 자료', '기존 사진'],
    ['https://example.com/a.png', 'https://example.com/b.mp4', 'https://example.com/', 'https://example.com/c.png'],
    ['1', '1', '', ''],
    2,
  )
  assert.ok(Array.isArray(attachments))
  const stored = normalizeExperienceAttachments(attachments)
  assert.deepEqual(stored.map(({ afterSection }) => afterSection), [1, 1, undefined, undefined])
  const blocks = interleaveExperienceContent(['도입', '결론'], [stored[0], stored[1], stored[3]])
  assert.deepEqual(blocks.map((block) => block.kind === 'text' ? block.section : block.attachment.title),
    ['도입', '첫 사진', '영상', '결론', '기존 사진'])
  const [intro, image, video, ending, legacy] = blocks
  assert.deepEqual(getPositionedMedia([image, intro, video, ending, legacy]).map(({ afterSection }) => afterSection),
    [0, 1, 2])
})

test('미디어 위치의 범위와 형식을 검증하고 링크에 위치를 허용하지 않는다', () => {
  for (const [kind, position] of [['image', '-1'], ['image', '3'], ['image', '1.5'], ['link', '0']]) {
    assert.equal(typeof parseExperienceAttachments([kind], ['자료'], ['https://example.com/file'], [position], 2), 'string')
  }
})
