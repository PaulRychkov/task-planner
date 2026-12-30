import type { ReactNode } from 'react'
import { BarChart3, Settings, Tags, Target, type LucideIcon } from 'lucide-react'
import { useBody, useGoals, useOccurrences, useTopics } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { addDays } from '../../lib/dates'
import { count } from '../../lib/format'
import { buildTopicTree } from '../../lib/tree'
import { useToday } from '../../lib/useToday'
import { needsAttention, usePhoneChecks } from '../../lifecycle'
import { navigate } from '../../nav/router'
import { goalsLabel } from '../../shell/navItems'
import { Screen } from '../../shell/Screen'
import { List, Row } from '../../ui'
import { num } from '../../wellness'

const NAMED_TOPICS = 2

function Chip({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-tint text-accent">
      <Icon size={20} aria-hidden />
    </span>
  )
}

function useGoalsNote(features: FeatureSwitches): string {
  const goals = useGoals(features.on('goals'))
  const body = useBody(features.on('body'))
  const parts: string[] = []
  const active = goals.data?.filter((g) => g.goal.status === 'active').length ?? 0
  if (active > 0) parts.push(count(active, 'цель', 'цели', 'целей'))
  const weight = body.data?.weight?.value
  if (weight) parts.push(`вес ${num(weight, 1)} кг`)
  if (parts.length > 0) return parts.join(', ')
  return features.on('goals') ? 'Цели, вес и замеры тела' : 'Вес и замеры тела'
}

export default function MoreScreen({ features }: { features: FeatureSwitches }) {
  const today = useToday()
  const goalsNote = useGoalsNote(features)
  const week = useOccurrences(addDays(today, -6), today)
  const topics = useTopics()
  const problems = usePhoneChecks().filter(needsAttention).length
  const done = week.data?.filter((o) => o.status === 'completed').length ?? 0
  const living = topics.data?.filter((t) => !t.is_archived) ?? []
  const roots = buildTopicTree(living).map((node) => node.topic.name)
  const names = roots.length > NAMED_TOPICS ? `${roots.slice(0, NAMED_TOPICS).join(', ')} и ещё ${roots.length - NAMED_TOPICS}` : roots.join(', ')
  const topicsNote: ReactNode =
    living.length === 0 ? 'Группы для задач' : [count(living.length, 'тема', 'темы', 'тем'), names].filter(Boolean).join(' · ')
  const settingsNote: ReactNode = problems > 0 ? <span className="text-ink">Требует внимания: {problems}</span> : 'Разделы, бот и приложение'

  return (
    <Screen testid="more-screen" title="Ещё">
      <List>
        {(features.on('goals') || features.on('body')) && (
          <Row testid="more-goals" leading={<Chip icon={Target} />} title={goalsLabel(features)} secondary={goalsNote} onPress={() => navigate('goals')} chevron wrap />
        )}
        <Row
          testid="more-stats"
          leading={<Chip icon={BarChart3} />}
          title="Статистика"
          secondary={done > 0 ? `Выполнено: ${done} за неделю` : 'Итоги по дням и темам'}
          onPress={() => navigate('stats')}
          chevron
          wrap
        />
        <Row testid="more-topics" leading={<Chip icon={Tags} />} title="Темы" secondary={topicsNote} onPress={() => navigate('topics')} chevron wrap />
        <Row testid="more-settings" leading={<Chip icon={Settings} />} title="Настройки" secondary={settingsNote} onPress={() => navigate('settings')} chevron wrap />
      </List>
    </Screen>
  )
}
