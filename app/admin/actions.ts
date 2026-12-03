'use server'

import { ObjectId } from 'mongodb'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import {
  createAdminSession,
  hasAdminSession,
  isAdminConfigured,
  verifyAdminPassword,
} from '@/lib/admin-auth'
import {
  getDatabaseExperiences,
  getExperienceCollection,
  saveHomepageFeaturedExperienceIds,
  type Experience,
} from '@/lib/experiences'
import { isExperienceActivityGroup, isExperienceTemplateId } from '@/lib/experience-templates'
import { MAX_EXPERIENCE_TAG_LENGTH, MAX_EXPERIENCE_TAGS, splitExperienceTags } from '@/lib/experience-tags'
import {
  getLegacyReferenceAttachment,
  MAX_EXPERIENCE_ATTACHMENTS,
  MAX_MIGRATED_EXPERIENCE_ATTACHMENTS,
  normalizeExperienceAttachments,
  parseExperienceAttachments,
} from '@/lib/experience-attachments'
import { registerAdminLoginAttempt } from '@/lib/admin-login-rate-limit'
import {
  formatExperienceDate,
  isValidDateInput,
} from '@/lib/experience-dates'

export type AdminActionState = {
  error?: string
  success?: boolean
}

function getText(formData: FormData, key: string) {
  const value = formData.get(key)
  return typeof value === 'string' ? value.trim() : ''
}

export async function loginAdmin(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  try {
    const attempt = await registerAdminLoginAttempt()
    if (!attempt.allowed) {
      return { error: '로그인 시도가 너무 많습니다. 잠시 후 다시 시도해주세요.' }
    }
  } catch (error) {
    console.error('Failed to verify admin login rate limit:', error)
    return { error: '로그인을 확인할 수 없습니다. 잠시 후 다시 시도해주세요.' }
  }

  const passwordValue = formData.get('password')
  const password = typeof passwordValue === 'string' ? passwordValue : ''
  if (!verifyAdminPassword(password)) {
    return {
      error: isAdminConfigured()
        ? '비밀번호가 올바르지 않습니다.'
        : '관리자 인증 환경 변수(ADMIN_PASSWORD, ADMIN_SESSION_SECRET)를 설정해주세요.',
    }
  }

  await createAdminSession()
  redirect('/admin')
}

function parseExperience(formData: FormData): Experience | string {
  const id = getText(formData, 'id')
  const template = getText(formData, 'template')
  const activityGroup = getText(formData, 'activityGroup')
  const ongoing = getText(formData, 'ongoing')
  const title = getText(formData, 'title')
  const description = getText(formData, 'description')
  const image = getText(formData, 'image')
  const startDate = getText(formData, 'startDate')
  const endDate = getText(formData, 'endDate')
  const tags = splitExperienceTags(getText(formData, 'tags'))
  const headings = formData.getAll('sectionHeading')
  const bodies = formData.getAll('sectionBody')
  const attachments = parseExperienceAttachments(
    formData.getAll('attachmentKind'),
    formData.getAll('attachmentTitle'),
    formData.getAll('attachmentUrl'),
    MAX_MIGRATED_EXPERIENCE_ATTACHMENTS,
  )

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    return 'ID는 영문 소문자, 숫자, 하이픈만 사용할 수 있습니다.'
  }
  if (!isExperienceTemplateId(template)) {
    return '지원하는 경험 템플릿을 선택해주세요.'
  }
  if ((activityGroup || !getText(formData, 'originalId')) && !isExperienceActivityGroup(activityGroup)) {
    return '활동 구분을 선택해주세요.'
  }
  if (ongoing && (ongoing !== '1' || endDate)) {
    return '현재 활동 중인 경험은 종료일을 입력하지 않습니다.'
  }
  if (typeof attachments === 'string') return attachments
  if (!title || !description || !image) {
    return '모든 필수 항목을 입력해주세요.'
  }
  if (!isValidDateInput(startDate)) {
    return '올바른 시작 날짜를 선택해주세요.'
  }
  if (endDate && !isValidDateInput(endDate)) {
    return '올바른 종료 날짜를 선택해주세요.'
  }
  if (endDate && endDate < startDate) {
    return '종료 날짜는 시작 날짜보다 빠를 수 없습니다.'
  }
  if (tags.length === 0 || tags.length > MAX_EXPERIENCE_TAGS || tags.some((tag) => tag.length > MAX_EXPERIENCE_TAG_LENGTH)) {
    return '태그를 1개 이상 입력해주세요. 태그는 쉼표로 구분하며 최대 20개까지 가능합니다.'
  }
  if (headings.length === 0 || headings.length !== bodies.length || headings.length > 20) {
    return '경험 내용은 1개 이상 입력해주세요.'
  }
  if (
    !(
      image.startsWith('/') && !image.startsWith('//')
    ) &&
    !/^https:\/\/\S+$/i.test(image)
  ) {
    return '이미지는 https:// 또는 / 로 시작하는 주소를 입력해주세요.'
  }

  const sections = headings.map((heading, index) => ({
    heading: typeof heading === 'string' ? heading.trim() : '',
    body: typeof bodies[index] === 'string' ? String(bodies[index]).trim() : '',
  }))
  if (sections.some((section) => !section.heading || !section.body)) {
    return '경험 내용의 제목과 본문을 모두 입력해주세요.'
  }

  return {
    id,
    template,
    ...(isExperienceActivityGroup(activityGroup) ? { activityGroup } : {}),
    ...(ongoing ? { ongoing: true } : {}),
    title,
    description,
    image,
    date: formatExperienceDate(startDate, endDate || undefined) + (ongoing ? ' ~ 현재' : ''),
    startDate,
    ...(endDate ? { endDate } : {}),
    tags: [...new Set(tags)],
    attachments,
    sections,
  }
}

function recordIdFilter(id: string) {
  const alternatives: Array<{ id: string } | { _id: ObjectId }> = [{ id }]
  if (/^[a-f\d]{24}$/i.test(id)) {
    alternatives.push({ _id: new ObjectId(id) })
  }
  return { $or: alternatives }
}

export async function saveExperience(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  if (!(await hasAdminSession())) redirect('/admin')

  const parsed = parseExperience(formData)
  if (typeof parsed === 'string') return { error: parsed }

  const originalId = getText(formData, 'originalId')
  try {
    const collection = await getExperienceCollection()
    const existing = originalId
      ? await collection.findOne(recordIdFilter(originalId))
      : null
    if (originalId && !existing) {
      return { error: '수정할 경험을 찾을 수 없습니다.' }
    }
    if (parsed.attachments.length > MAX_EXPERIENCE_ATTACHMENTS &&
        parsed.attachments.length > normalizeExperienceAttachments(existing?.attachments, existing?.referenceLink).length) {
      return { error: `첨부 자료는 최대 ${MAX_EXPERIENCE_ATTACHMENTS}개까지 등록할 수 있습니다.` }
    }

    const duplicate = await collection.findOne({
      id: parsed.id,
      ...(existing ? { _id: { $ne: existing._id } } : {}),
    })
    if (duplicate) return { error: '이미 사용 중인 ID입니다.' }

    if (existing) {
      await collection.updateOne(
        { _id: existing._id },
        {
          $set: parsed,
          $unset: {
            author: '',
            ...(!parsed.endDate ? { endDate: '' } : {}),
            ...(!parsed.ongoing ? { ongoing: '' } : {}),
            ...(getLegacyReferenceAttachment(existing.referenceLink) ? { referenceLink: '' } : {}),
          },
        },
      )
    } else {
      await collection.insertOne(parsed)
    }
  } catch (error) {
    console.error('Failed to save experience:', error)
    return { error: '저장에 실패했습니다. DB 연결 및 설정을 확인해주세요.' }
  }

  revalidatePath('/')
  revalidatePath('/experience')
  revalidatePath('/experience/[id]', 'page')
  revalidatePath('/admin')
  return { success: true }
}

export async function deleteExperience(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  if (!(await hasAdminSession())) redirect('/admin')
  const id = getText(formData, 'id')
  if (!id) return { error: '삭제할 경험 ID가 없습니다.' }

  try {
    const collection = await getExperienceCollection()
    const result = await collection.deleteOne(recordIdFilter(id))
    if (!result.deletedCount) {
      return { error: '삭제할 경험을 찾을 수 없습니다.' }
    }
  } catch (error) {
    console.error('Failed to delete experience:', error)
    return { error: '삭제에 실패했습니다. DB 연결 및 설정을 확인해주세요.' }
  }

  revalidatePath('/')
  revalidatePath('/experience')
  revalidatePath('/experience/[id]', 'page')
  revalidatePath('/admin')
  return { success: true }
}

export async function saveFeaturedExperiences(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  if (!(await hasAdminSession())) redirect('/admin')

  const rawIds = formData.getAll('featuredExperienceIds')
  if (rawIds.length > 3 || rawIds.some((id) => typeof id !== 'string' || !id)) {
    return { error: '홈 화면에는 경험을 최대 3개까지 선택할 수 있습니다.' }
  }

  const ids = rawIds.filter((id): id is string => typeof id === 'string')
  if (new Set(ids).size !== ids.length) {
    return { error: '같은 경험을 중복해서 선택할 수 없습니다.' }
  }

  try {
    const experiences = await getDatabaseExperiences()
    if (ids.some((id) => !experiences.some((experience) => experience.id === id))) {
      return { error: '목록에서 경험을 다시 선택해주세요.' }
    }
    await saveHomepageFeaturedExperienceIds(ids)
  } catch (error) {
    console.error('Failed to save featured experiences:', error)
    return { error: '홈 화면 설정 저장에 실패했습니다. DB 연결 및 설정을 확인해주세요.' }
  }

  revalidatePath('/')
  revalidatePath('/admin')
  return { success: true }
}
