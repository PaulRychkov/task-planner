import { BarChart3, CalendarDays, Ellipsis, Settings, Sun, Tags, Target, Utensils, type LucideIcon } from 'lucide-react'
import { Barbell } from '../ui/icons'
import type { FeatureSwitches } from '../features'
import { MORE_CHILDREN, type Screen } from '../nav/router'

export interface NavItem {
  screen: Screen
  label: string
  icon: LucideIcon
}

const TODAY: NavItem = { screen: 'today', label: 'Сегодня', icon: Sun }
const PLAN: NavItem = { screen: 'plan', label: 'План', icon: CalendarDays }
const SPORT: NavItem = { screen: 'sport', label: 'Спорт', icon: Barbell }
const NUTRITION: NavItem = { screen: 'nutrition', label: 'Питание', icon: Utensils }
const MORE: NavItem = { screen: 'more', label: 'Ещё', icon: Ellipsis }
const STATS: NavItem = { screen: 'stats', label: 'Статистика', icon: BarChart3 }
const TOPICS: NavItem = { screen: 'topics', label: 'Темы', icon: Tags }
const SETTINGS: NavItem = { screen: 'settings', label: 'Настройки', icon: Settings }

export function goalsLabel(features: FeatureSwitches): string {
  if (features.on('goals') && features.on('body')) return 'Цели и тело'
  return features.on('goals') ? 'Цели' : 'Тело'
}

export interface NavModel {
  tabs: NavItem[]
  more: NavItem[]
  rail: NavItem[]
}

export function buildNav(features: FeatureSwitches): NavModel {
  const goals: NavItem[] =
    features.on('goals') || features.on('body') ? [{ screen: 'goals', label: goalsLabel(features), icon: Target }] : []
  const tabs = [TODAY, PLAN, ...(features.on('sport') ? [SPORT] : []), ...(features.on('nutrition') ? [NUTRITION] : []), MORE]
  const more = [...goals, STATS, TOPICS, SETTINGS]
  const rail = [TODAY, PLAN, ...(features.on('sport') ? [SPORT] : []), ...(features.on('nutrition') ? [NUTRITION] : []), ...more]
  return { tabs, more, rail }
}

export function visibleScreen(screen: Screen, nav: NavModel, desktop: boolean): Screen {
  if (screen === 'more') return desktop ? 'today' : 'more'
  const known = nav.rail.some((item) => item.screen === screen)
  return known ? screen : 'today'
}

export const isMoreScreen = (screen: Screen): boolean => screen === 'more' || MORE_CHILDREN.includes(screen)
