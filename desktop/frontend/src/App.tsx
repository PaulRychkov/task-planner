import { useCallback, useEffect, useRef, useState } from 'react'
import { BarChart3, CalendarDays, CircleAlert, Dumbbell, Ellipsis, ListTodo, Settings, Tags, Target, Utensils } from 'lucide-react'
import { api } from './api'
import { useBack } from './back'
import type { Task, Topic } from './types'
import CalendarView from './components/CalendarView'
import TasksView from './components/TasksView'
import TopicsView from './components/TopicsView'
import StatsView from './components/StatsView'
import AppView from './components/AppView'
import CloseDialog from './components/CloseDialog'
import SportView from './components/sport/SportView'
import NutritionView from './components/nutrition/NutritionView'
import GoalsView from './components/goals/GoalsView'
import { onResumed, useLifecycle } from './lifecycle'
import { useFeatures, type FeatureSwitches } from './features'

type View = 'calendar' | 'tasks' | 'sport' | 'nutrition' | 'goals' | 'topics' | 'stats' | 'app'

interface NavItem {
  view: View
  label: string
  icon: typeof CalendarDays
}

const BOTTOM_TABS = 4

const navFor = (features: FeatureSwitches): NavItem[] => [
  { view: 'calendar', label: 'Календарь', icon: CalendarDays },
  { view: 'tasks', label: 'Задачи', icon: ListTodo },
  ...(features.on('sport') ? [{ view: 'sport' as const, label: 'Спорт', icon: Dumbbell }] : []),
  ...(features.on('nutrition') ? [{ view: 'nutrition' as const, label: 'Питание', icon: Utensils }] : []),
  ...(features.on('goals') || features.on('body')
    ? [{ view: 'goals' as const, label: features.on('goals') ? 'Цели' : 'Тело', icon: Target }]
    : []),
  { view: 'topics', label: 'Темы', icon: Tags },
  { view: 'stats', label: 'Статистика', icon: BarChart3 },
  { view: 'app', label: 'Приложение', icon: Settings },
]

export default function App() {
  const [view, setView] = useState<View>('calendar')
  const [topics, setTopics] = useState<Topic[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [online, setOnline] = useState(true)
  const [connection, setConnection] = useState(0)
  const wasOnline = useRef(true)
  const [error, setError] = useState<string | null>(null)
  const lifecycle = useLifecycle()
  const features = useFeatures()
  const [more, setMore] = useState(false)
  const nav = navFor(features)
  const shown = nav.some((n) => n.view === view) ? view : 'calendar'
  const rest = nav.slice(BOTTOM_TABS)
  const reloadFeatures = features.reload
  const open = (v: View) => {
    setView(v)
    setMore(false)
  }

  useBack(() => setMore(false), more)

  const reload = useCallback(async () => {
    try {
      const ok = await api.health()
      setOnline(ok)
      if (!ok) return
      const [t, ts] = await Promise.all([api.listTopics(true), api.listTasks()])
      setTopics(t)
      setTasks(ts)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => {
    const timer = setInterval(() => {
      void api.health().then((ok) => {
        setOnline((prev) => {
          if (ok && !prev) {
            void reload()
          }
          return ok
        })
      })
    }, online ? 15000 : 4000)
    return () => clearInterval(timer)
  }, [reload, online])

  useEffect(
    () =>
      onResumed(() => {
        void reload()
        setConnection((n) => n + 1)
      }),
    [reload],
  )

  useEffect(() => {
    if (online && !wasOnline.current) {
      setConnection((n) => n + 1)
      reloadFeatures()
    }
    wasOnline.current = online
  }, [online, reloadFeatures])

  return (
    <div className="flex h-screen overflow-hidden pt-[env(safe-area-inset-top)]">
      {lifecycle.question && <CloseDialog question={lifecycle.question} onDone={() => lifecycle.ask(null)} />}
      <aside className="hidden md:flex w-56 shrink-0 border-r border-slate-200 bg-surface flex-col">
        <div className="px-5 py-5 flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-primary flex items-center justify-center text-white font-bold text-lg">
            З
          </div>
          <div>
            <div className="font-semibold leading-tight">Задачи</div>
            <div className="text-xs text-muted">activization</div>
          </div>
        </div>
        <nav className="px-3 space-y-1">
          {nav.map(({ view: v, label, icon: Icon }) => (
            <button
              key={v}
              data-testid={`nav-${v}`}
              onClick={() => open(v)}
              className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                shown === v ? 'bg-primary/10 text-primary-dark' : 'text-muted hover:bg-slate-100 hover:text-ink'
              }`}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>
        <div className="mt-auto px-5 py-4 text-xs text-muted flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${online ? 'bg-success' : 'bg-danger'}`} />
          {online ? 'backend доступен' : 'backend недоступен'}
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto pb-16 md:pb-0">
        {!online && (
          <div className="m-4 md:m-6 card p-4 flex flex-wrap items-center gap-3 text-sm text-danger border-danger/30">
            <CircleAlert size={18} />
            Бэкенд не отвечает — запусти tasks backend и обнови.
            <button className="btn-outline ml-auto" onClick={() => void reload()}>
              Обновить
            </button>
          </div>
        )}
        {error && <div className="m-6 card p-4 text-sm text-danger border-danger/30">{error}</div>}
        {shown === 'calendar' && <CalendarView key={connection} features={features} onDataChanged={reload} />}
        {shown === 'sport' && <SportView key={connection} features={features} />}
        {shown === 'nutrition' && <NutritionView key={connection} features={features} />}
        {shown === 'goals' && <GoalsView key={connection} features={features} />}
        {shown === 'tasks' && <TasksView tasks={tasks} topics={topics} onDataChanged={reload} />}
        {shown === 'topics' && <TopicsView topics={topics} onDataChanged={reload} />}
        {shown === 'stats' && <StatsView tasks={tasks} topics={topics} />}
        {shown === 'app' && <AppView lifecycle={lifecycle} features={features} />}
      </main>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 flex border-t border-slate-200 bg-surface pb-[max(0.9rem,env(safe-area-inset-bottom))]">
        {nav.slice(0, BOTTOM_TABS).map(({ view: v, label, icon: Icon }) => (
          <button
            key={v}
            data-testid={`bottom-${v}`}
            onClick={() => open(v)}
            aria-label={label}
            aria-current={shown === v ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
              shown === v ? 'text-primary-dark' : 'text-muted'
            }`}
          >
            <Icon size={20} />
            {label}
          </button>
        ))}
        <button
          data-testid="bottom-more"
          onClick={() => setMore(!more)}
          aria-label="Ещё"
          aria-expanded={more}
          className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
            more || rest.some((n) => n.view === shown) ? 'text-primary-dark' : 'text-muted'
          }`}
        >
          <Ellipsis size={20} />
          {rest.find((n) => n.view === shown)?.label ?? 'Ещё'}
        </button>
      </nav>

      {more && (
        <div className="fixed inset-0 z-20 bg-ink/30 md:hidden" onClick={() => setMore(false)}>
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-surface p-3 pb-24 shadow-xl">
            {rest.map(({ view: v, label, icon: Icon }) => (
              <button
                key={v}
                data-testid={`more-${v}`}
                onClick={() => open(v)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${shown === v ? 'bg-primary/10 text-primary-dark' : 'text-ink'}`}
              >
                <Icon size={20} />
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
