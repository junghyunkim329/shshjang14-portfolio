export const EXPERIENCE_TEMPLATE_IDS = [
  'project',
  'competition',
  'conference',
  'activity',
] as const

export type ExperienceTemplateId = (typeof EXPERIENCE_TEMPLATE_IDS)[number]

export const EXPERIENCE_ACTIVITY_GROUPS = ['교내', '대외'] as const
export type ExperienceActivityGroup = (typeof EXPERIENCE_ACTIVITY_GROUPS)[number]

export function isExperienceActivityGroup(value: string): value is ExperienceActivityGroup {
  return EXPERIENCE_ACTIVITY_GROUPS.some((group) => group === value)
}

export function getExperienceActivityGroupLabel(group: ExperienceActivityGroup) {
  return group === '교내' ? '대내' : group
}

type ExperienceTemplate = {
  label: string
  description: string
  headings: readonly string[]
}

export const EXPERIENCE_TEMPLATES: Record<
  ExperienceTemplateId,
  ExperienceTemplate
> = {
  project: {
    label: '프로젝트',
    description: '문제 해결 과정과 구현 결과를 중심으로 작성합니다.',
    headings: [
      '배경과 문제',
      '나의 역할',
      '진행 과정',
      '어려움과 해결',
      '결과',
      '회고',
    ],
  },
  competition: {
    label: '공모전',
    description: '공모 주제부터 아이디어, 기여와 결과를 정리합니다.',
    headings: [
      '공모 주제',
      '아이디어',
      '나의 기여',
      '진행 과정',
      '결과',
      '회고',
    ],
  },
  conference: {
    label: '컨퍼런스',
    description: '참여 목적과 배운 내용, 이후의 적용을 기록합니다.',
    headings: ['참여 목적', '주요 세션과 활동', '핵심 배움', '적용 내용'],
  },
  activity: {
    label: '활동',
    description: '대외활동과 동아리 등에서 맡은 역할과 성과를 기록합니다.',
    headings: ['참여 배경', '주요 활동', '나의 역할', '성과', '배운 점'],
  },
}

export function isExperienceTemplateId(
  value: string,
): value is ExperienceTemplateId {
  return EXPERIENCE_TEMPLATE_IDS.some((templateId) => templateId === value)
}

export function createTemplateSections(templateId: ExperienceTemplateId) {
  return EXPERIENCE_TEMPLATES[templateId].headings.map((heading) => ({
    heading,
    body: '',
  }))
}

export function shouldPreserveTemplateSections(
  templateId: ExperienceTemplateId,
  sections: ReadonlyArray<{ heading: string; body: string }>,
  defaultCount?: number,
) {
  const defaultHeadings = EXPERIENCE_TEMPLATES[templateId].headings.slice(0, defaultCount)
  return (
    sections.length !== defaultHeadings.length ||
    sections.some(
      (section, index) =>
        Boolean(section.body.trim()) ||
        section.heading !== defaultHeadings[index],
    )
  )
}

export function getExperienceTemplateLabel(templateId: ExperienceTemplateId) {
  return EXPERIENCE_TEMPLATES[templateId].label
}

export function formatExperienceTypeLabel(
  templateId: ExperienceTemplateId,
  activityGroup?: ExperienceActivityGroup,
) {
  const templateLabel = getExperienceTemplateLabel(templateId)
  return activityGroup && isExperienceActivityGroup(activityGroup)
    ? `${getExperienceActivityGroupLabel(activityGroup)} ${templateLabel}`
    : templateLabel
}
