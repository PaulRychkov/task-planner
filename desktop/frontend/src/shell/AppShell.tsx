import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useConnectionWatch } from '../data/connection'
import { TopicTones } from '../data/topicTones'
import { useFeatures } from '../features'
import { useLifecycle } from '../lifecycle'
import { useRoute } from '../nav/router'
import { ADD_DOCK_ID, ToastHost, useDesktop } from '../ui'
import { CloseDialog } from './CloseDialog'
import { Rail } from './Rail'
import { ScreenSwitch } from './ScreenSwitch'
import { TabBar } from './TabBar'
import { buildNav, visibleScreen } from './navItems'

function useScrollPerScreen(screen: string) {
  const offsets = useRef(new Map<string, number>())
  const shown = useRef(screen)
  useEffect(() => {
    const keep = () => offsets.current.set(shown.current, window.scrollY)
    window.addEventListener('scroll', keep, { passive: true })
    return () => window.removeEventListener('scroll', keep)
  }, [])
  useLayoutEffect(() => {
    if (shown.current === screen) return
    shown.current = screen
    window.scrollTo(0, offsets.current.get(screen) ?? 0)
  }, [screen])
}

export default function AppShell() {
  const route = useRoute()
  const desktop = useDesktop()
  const features = useFeatures()
  const lifecycle = useLifecycle()
  useConnectionWatch()
  const nav = useMemo(() => buildNav(features), [features])
  const screen = visibleScreen(route.screen, nav, desktop)
  useScrollPerScreen(screen)

  return (
    <TopicTones>
      <div className="flex min-h-dvh bg-canvas">
        {desktop && <Rail items={nav.rail} active={screen} />}
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex min-w-0 flex-1 flex-col">
            <ScreenSwitch screen={screen} features={features} lifecycle={lifecycle} desktop={desktop} />
          </main>
          {!desktop && (
            <div className="sticky bottom-0 z-30">
              <div id={ADD_DOCK_ID} className="border-t border-hairline bg-surface px-4 py-2 empty:hidden" />
              <TabBar items={nav.tabs} active={screen} />
            </div>
          )}
        </div>
        <ToastHost />
        {lifecycle.question && <CloseDialog question={lifecycle.question} onDone={() => lifecycle.ask(null)} />}
      </div>
    </TopicTones>
  )
}
