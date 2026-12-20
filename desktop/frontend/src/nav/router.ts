import { createStore, useStore } from '../lib/store'
import { closeTopLayer } from './layers'

export type Screen = 'today' | 'plan' | 'sport' | 'nutrition' | 'more' | 'goals' | 'stats' | 'topics' | 'settings'
export type PlanTab = 'calendar' | 'tasks'

export interface Route {
  screen: Screen
  planTab: PlanTab
}

const SCREENS: Screen[] = ['today', 'plan', 'sport', 'nutrition', 'more', 'goals', 'stats', 'topics', 'settings']
export const MORE_CHILDREN: Screen[] = ['goals', 'stats', 'topics', 'settings']
const DESKTOP_QUERY = '(min-width: 768px)'

export const isDesktop = (): boolean => window.matchMedia(DESKTOP_QUERY).matches

function parse(hash: string): Route {
  const [screen, tab] = hash.replace(/^#\/?/, '').split('/')
  return {
    screen: SCREENS.find((s) => s === screen) ?? 'today',
    planTab: tab === 'tasks' ? 'tasks' : 'calendar',
  }
}

function format(route: Route): string {
  return route.screen === 'plan' ? `#/plan/${route.planTab}` : `#/${route.screen}`
}

const store = createStore<Route>(parse(window.location.hash))

function replace(next: Route): void {
  const current = store.get()
  if (next.screen === current.screen && next.planTab === current.planTab) return
  window.history.replaceState(window.history.state, '', format(next))
  store.set(next)
}

export const navigate = (screen: Screen): void => replace({ ...store.get(), screen })

export const selectPlanTab = (planTab: PlanTab): void => replace({ ...store.get(), planTab })

export function goBack(): boolean {
  if (closeTopLayer()) return true
  const { screen } = store.get()
  if (MORE_CHILDREN.includes(screen) && !isDesktop()) {
    navigate('more')
    return true
  }
  if (screen !== 'today') {
    navigate('today')
    return true
  }
  return false
}

window.addEventListener('hashchange', () => store.set(parse(window.location.hash)))
window.addEventListener('app-back', (event) => {
  if (goBack()) event.preventDefault()
})
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeTopLayer()
})

export const useRoute = (): Route => useStore(store)
