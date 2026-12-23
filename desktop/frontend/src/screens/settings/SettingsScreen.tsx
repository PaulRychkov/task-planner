import type { FeatureSwitches } from '../../features'
import type { LifecycleControl } from '../../lifecycle'
import { Screen } from '../../shell/Screen'
import { AppRows, PhoneNotes, PhoneProblems } from './AppRows'
import { FeatureRows } from './FeatureRows'

interface SettingsScreenProps {
  features: FeatureSwitches
  lifecycle: LifecycleControl
  onBack?: () => void
}

export default function SettingsScreen({ features, lifecycle, onBack }: SettingsScreenProps) {
  return (
    <Screen testid="settings-screen" title="Настройки" onBack={onBack}>
      <PhoneProblems />
      <FeatureRows features={features} />
      <AppRows lifecycle={lifecycle} />
      <PhoneNotes />
    </Screen>
  )
}
