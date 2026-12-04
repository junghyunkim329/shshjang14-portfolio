import type { ExperienceAttachment } from './experience-attachments.ts'

type ContentBlock<Text, Media> =
  | { kind: 'text'; section: Text }
  | { kind: 'media'; attachment: Media }

export function interleaveExperienceContent<Text, Media extends ExperienceAttachment>(
  sections: readonly Text[],
  media: readonly Media[],
): ContentBlock<Text, Media>[] {
  const mediaAfterSection = Array.from({ length: sections.length + 1 }, () => [] as Media[])
  for (const attachment of media) {
    const index = Math.min(attachment.afterSection ?? sections.length, sections.length)
    mediaAfterSection[index].push(attachment)
  }

  const blocks: ContentBlock<Text, Media>[] = mediaAfterSection[0].map((attachment) => ({ kind: 'media', attachment }))
  sections.forEach((section, index) => {
    blocks.push({ kind: 'text', section })
    for (const attachment of mediaAfterSection[index + 1]) {
      blocks.push({ kind: 'media', attachment })
    }
  })
  return blocks
}

export function getPositionedMedia<Text, Media extends ExperienceAttachment>(
  blocks: readonly ContentBlock<Text, Media>[],
) {
  let sectionCount = 0
  const media: Media[] = []
  for (const block of blocks) {
    if (block.kind === 'text') {
      sectionCount += 1
    } else {
      media.push({ ...block.attachment, afterSection: sectionCount })
    }
  }
  return media
}
