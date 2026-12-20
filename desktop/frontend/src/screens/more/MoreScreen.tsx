import { BarChart3, Settings, Tags, Target } from 'lucide-react'
import { useBody, useGoals, useOccurrences, useTopics } from '../../data/queries'
import type { FeatureSwitches } from '../../features'
import { addDays } from '../../lib/dates'
import { count } from '../../lib/format'
import { useToday } from '../../lib/useToday'
import { usePhoneChecks } from '../../lifecycle'
import { navigate } from '../../nav/router'
import { goalsLabel } from '../../shell/navItems'
import { Screen } from '../../shell/Screen'
import { List, Row } from '../../ui'
import { num } from '../../wellness'

function useGoalsValue(features: FeatureSwitches): string | undefined {
  const goals = useGoals(features.on('goals'))
  const body = useBody(features.on('body'))
  const active = goals.data?.filter((g) => g.goal.status === 'active').length ?? 0
  if (active > 0) return count(active, 'цель', 'цели', 'целей')
  const weight = body.data?.weight?.value
  return weight ? `${num(weight, 1)} кг` : undefined
}

export default function MoreScreen({ features }: { features: FeatureSwitches }) {
  const today = useToday()
  const goalsValue = useGoalsValue(features)
  const week = useOccurrences(addDays(today, -6), today)
  const topics = useTopics()
  const problems = usePhoneChecks().filter((check) => check.state !== 'ok').length
  const done = week.data?.filter((o) => o.status === 'completed').length
  return (
    <Screen testid="more-screen" title="Ещё">
      <List>
        {(features.on('goals') || features.on('body')) && (
          <Row testid="more-goals" leading={<Target size={20} aria-hidden />} title={goalsLabel(features)} value={goalsValue} onPress={() => navigate('goals')} chevron />
        )}
        <Row
          testid="more-stats"
          leading={<BarChart3 size={20} aria-hidden />}
          title="Статистика"
          value={done ? `${done} за неделю` : undefined}
          onPress={() => navigate('stats')}
          chevron
        />
        <Row
          testid="more-topics"
          leading={<Tags size={20} aria-hidden />}
          title="Темы"
          value={topics.data ? String(topics.data.filter((t) => !t.is_archived).length) : undefined}
          onPress={() => navigate('topics')}
          chevron
        />
        <Row
          testid="more-settings"
          leading={<Settings size={20} aria-hidden />}
          title="Настройки"
          value={problems > 0 ? <span className="text-ink">Требует внимания: {problems}</span> : undefined}
          onPress={() => navigate('settings')}
          chevron
        />
      </List>
    </Screen>
  )
}
