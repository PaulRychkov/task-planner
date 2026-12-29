import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { Topic } from '../types'
import { useTopics } from './queries'

export interface Tone {
  solid: string
  tint: string
}

export const TOPIC_TONES: Tone[] = [
  { solid: '#3D63C4', tint: '#EBF0FB' },
  { solid: '#17784B', tint: '#E4F3EA' },
  { solid: '#B23A6F', tint: '#F9E9F0' },
  { solid: '#7A4DB8', tint: '#F1EBF9' },
  { solid: '#00718F', tint: '#E3F5FA' },
  { solid: '#96389B', tint: '#F6EAF7' },
  { solid: '#24497A', tint: '#E6EDF7' },
  { solid: '#56607A', tint: '#ECEEF4' },
]

export const NO_TOPIC: Tone = { solid: '#64748B', tint: '#F1F5F9' }

const STORE = 'topic-tones'

type Slots = Record<string, number>

const byAge = (a: Topic, b: Topic) => (a.created_at ?? '').localeCompare(b.created_at ?? '') || a.id.localeCompare(b.id)

export function assignSlots(topics: Topic[], remembered: Slots): Slots {
  const slots: Slots = {}
  const used = TOPIC_TONES.map(() => 0)
  const ordered = [...topics].sort(byAge)
  const take = (id: string, slot: number) => {
    slots[id] = slot
    used[slot] += 1
  }
  for (const topic of ordered) if (topic.id in remembered) take(topic.id, remembered[topic.id] % TOPIC_TONES.length)
  for (const topic of ordered) if (!(topic.id in slots)) take(topic.id, used.indexOf(Math.min(...used)))
  return slots
}

function recall(): Slots {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '{}') as Slots
  } catch {
    return {}
  }
}

function slotsOf(topics: Topic[] | undefined): Slots {
  if (!topics || topics.length === 0) return {}
  const slots = assignSlots(topics, recall())
  localStorage.setItem(STORE, JSON.stringify(slots))
  return slots
}

export type ToneOf = (topicId: string | null | undefined) => Tone

const Tones = createContext<ToneOf>(() => NO_TOPIC)

export function TopicTones({ children }: { children: ReactNode }) {
  const topics = useTopics()
  const toneOf = useMemo<ToneOf>(() => {
    const slots = slotsOf(topics.data)
    return (topicId) => (topicId && topicId in slots ? TOPIC_TONES[slots[topicId]] : NO_TOPIC)
  }, [topics.data])
  return <Tones.Provider value={toneOf}>{children}</Tones.Provider>
}

export const useTopicTone = (): ToneOf => useContext(Tones)
