import type { FeatureSwitches } from '../features'
import type { LifecycleControl } from '../lifecycle'
import { navigate, type Screen } from '../nav/router'
import GoalsScreen from '../screens/goals/GoalsScreen'
import MoreScreen from '../screens/more/MoreScreen'
import NutritionScreen from '../screens/nutrition/NutritionScreen'
import PlanScreen from '../screens/plan/PlanScreen'
import SettingsScreen from '../screens/settings/SettingsScreen'
import SportScreen from '../screens/sport/SportScreen'
import StatsScreen from '../screens/stats/StatsScreen'
import TodayScreen from '../screens/today/TodayScreen'
import TopicsScreen from '../screens/topics/TopicsScreen'

interface ScreenSwitchProps {
  screen: Screen
  features: FeatureSwitches
  lifecycle: LifecycleControl
  desktop: boolean
}

export function ScreenSwitch({ screen, features, lifecycle, desktop }: ScreenSwitchProps) {
  const back = desktop ? undefined : () => navigate('more')
  switch (screen) {
    case 'plan':
      return <PlanScreen features={features} />
    case 'sport':
      return <SportScreen features={features} />
    case 'nutrition':
      return <NutritionScreen features={features} />
    case 'goals':
      return <GoalsScreen features={features} onBack={back} />
    case 'more':
      return <MoreScreen features={features} />
    case 'stats':
      return <StatsScreen onBack={back} />
    case 'topics':
      return <TopicsScreen onBack={back} />
    case 'settings':
      return <SettingsScreen features={features} lifecycle={lifecycle} onBack={back} />
    default:
      return <TodayScreen features={features} />
  }
}
