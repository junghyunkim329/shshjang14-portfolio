import { MongoClient, type Collection } from 'mongodb'
import {
  isExperienceTemplateId,
  type ExperienceActivityGroup,
  type ExperienceTemplateId,
} from '@/lib/experience-templates'
import {
  normalizeExperienceAttachments,
  type ExperienceAttachment,
} from '@/lib/experience-attachments'

export type Experience = {
  id: string
  template: ExperienceTemplateId
  activityGroup?: ExperienceActivityGroup
  ongoing?: boolean
  published?: boolean
  title: string
  description: string
  image: string
  date: string
  startDate?: string
  endDate?: string
  tags: string[]
  attachments: ExperienceAttachment[]
  sections: { heading: string; body: string }[]
  quote?: string
}

type StoredExperience = Omit<
  Experience,
  'attachments' | 'tags' | 'template'
> & {
  attachments?: unknown
  referenceLink?: string
  tags?: string[]
  template?: ExperienceTemplateId
  author?: string
}

type StoredHomepageSettings = {
  _id: string
  featuredExperienceIds?: string[]
}

let clientPromise: Promise<MongoClient> | null = null
function getClient() {
  if (!process.env.MONGODB_URI) return null
  clientPromise ??= new MongoClient(process.env.MONGODB_URI).connect()
  return clientPromise
}

export async function getExperienceCollection(): Promise<
  Collection<StoredExperience>
> {
  return (await getPortfolioDatabase()).collection<StoredExperience>(
    'experiences',
  )
}

export async function getPortfolioDatabase() {
  const client = getClient()
  if (!client) throw new Error('MONGODB_URI is not configured.')
  return (await client).db('today-record')
}

function normalizeExperience({
  _id,
  author: _author,
  referenceLink,
  ...experience
}: StoredExperience & { _id: unknown }): Experience {
  const id = String(experience.id ?? _id)
  const template = experience.template
  return {
    ...experience,
    id,
    published: experience.published === undefined || experience.published === true,
    template:
      template && isExperienceTemplateId(template) ? template : 'project',
    tags: experience.tags?.length ? experience.tags : ['기타'],
    attachments: normalizeExperienceAttachments(experience.attachments, referenceLink),
  }
}

export async function getExperiences() {
  const client = getClient()
  if (!client) return []
  try {
    const docs = await (await client)
      .db('today-record')
      .collection<StoredExperience>('experiences')
      .find({ $or: [{ published: true }, { published: { $exists: false } }] })
      .sort({ startDate: -1, date: -1 })
      .toArray()
    return docs.map(normalizeExperience)
  } catch (error) {
    console.error('Failed to load experiences:', error)
    return []
  }
}

export async function getDatabaseExperiences() {
  const collection = await getExperienceCollection()
  const docs = await collection
    .find({})
    .sort({ startDate: -1, date: -1 })
    .toArray()
  return docs.map(normalizeExperience)
}

export async function getHomepageFeaturedExperienceIds() {
  const client = getClient()
  if (!client) return []
  try {
    const settings = await (await client)
      .db('today-record')
      .collection<StoredHomepageSettings>('settings')
      .findOne({ _id: 'homepage' })
    return Array.isArray(settings?.featuredExperienceIds)
      ? settings.featuredExperienceIds.filter(
          (id): id is string => typeof id === 'string',
        )
      : []
  } catch (error) {
    console.error('Failed to load homepage settings:', error)
    return []
  }
}

export async function saveHomepageFeaturedExperienceIds(ids: string[]) {
  const client = getClient()
  if (!client) {
    throw new Error('MONGODB_URI is not configured.')
  }

  await (await client)
    .db('today-record')
    .collection<StoredHomepageSettings>('settings')
    .updateOne(
      { _id: 'homepage' },
      { $set: { featuredExperienceIds: ids } },
      { upsert: true },
    )
}

export async function getExperience(id: string) {
  const all = await getExperiences()
  return all.find((experience) => experience.id === id)
}
