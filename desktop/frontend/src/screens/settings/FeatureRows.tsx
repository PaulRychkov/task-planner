import { useState } from 'react'
import { ClipboardCheck, CornerDownRight, Dumbbell, LayoutGrid, Lightbulb, Scale, Target, Utensils, type LucideIcon } from 'lucide-react'
import type { FeatureSwitches } from '../../features'
import type { Feature } from '../../wellness'
import { List, Row, Section, Sheet, Switch, SwitchRow } from '../../ui'

const BOT_KEYS = ['sport.survey', 'nutrition.advice']

const ICONS: Record<string, LucideIcon> = {
  sport: Dumbbell,
  nutrition: Utensils,
  body: Scale,
  goals: Target,
  'sport.survey': ClipboardCheck,
  'nutrition.advice': Lightbulb,
}

function FeatureSwitch({ feature, secondary, disabled, onChange }: { feature: Feature; secondary?: string; disabled?: boolean; onChange: (on: boolean) => void }) {
  const Icon = ICONS[feature.key] ?? LayoutGrid
  return (
    <Row
      leading={<Icon size={20} aria-hidden />}
      title={feature.title}
      secondary={secondary ?? feature.about}
      wrap
      muted={disabled}
      trailing={<Switch checked={feature.on} onChange={onChange} label={feature.title} disabled={disabled} testid={`feature-${feature.key}`} />}
    />
  )
}

const partsOf = (features: FeatureSwitches, feature: Feature): Feature[] =>
  features.list.filter((part) => part.parent === feature.key && !BOT_KEYS.includes(part.key))

function PartsSheet({ features, feature, onClose }: { features: FeatureSwitches; feature: Feature; onClose: () => void }) {
  return (
    <Sheet title={feature.title} onClose={onClose} size="form" testid="feature-parts-sheet">
      <List flush className="mb-4">
        {partsOf(features, feature).map((part) => (
          <SwitchRow
            key={part.key}
            title={part.title}
            secondary={part.about}
            checked={part.on}
            onChange={(on) => features.change(part.key, on)}
            testid={`feature-${part.key}`}
          />
        ))}
      </List>
    </Sheet>
  )
}

export function FeatureRows({ features }: { features: FeatureSwitches }) {
  const [opened, setOpened] = useState<string | null>(null)
  const top = features.list.filter((feature) => !feature.parent)
  const bot = features.list.filter((feature) => BOT_KEYS.includes(feature.key))
  const sheetFeature = top.find((feature) => feature.key === opened)
  if (top.length === 0) return null
  return (
    <>
      <Section title="Разделы" testid="features-section">
        <List>
          {top.flatMap((feature) => {
            const parts = partsOf(features, feature)
            const shown = parts.filter((part) => part.on).length
            return [
              <FeatureSwitch key={feature.key} feature={feature} onChange={(on) => features.change(feature.key, on)} />,
              ...(feature.on && parts.length > 0
                ? [
                    <Row
                      key={`${feature.key}-parts`}
                      testid={`feature-parts-${feature.key}`}
                      dense
                      className="bg-canvas"
                      leading={
                        <span className="flex w-5 justify-center">
                          <CornerDownRight size={16} className="text-muted" aria-hidden />
                        </span>
                      }
                      title="Что показывать"
                      value={`${shown} из ${parts.length}`}
                      onPress={() => setOpened(feature.key)}
                      chevron
                    />,
                  ]
                : []),
            ]
          })}
        </List>
      </Section>
      {bot.length > 0 && (
        <Section title="Бот" testid="bot-section">
          <List>
            {bot.map((feature) => {
              const parent = features.list.find((item) => item.key === feature.parent)
              const blocked = parent !== undefined && !parent.on
              return (
                <FeatureSwitch
                  key={feature.key}
                  feature={feature}
                  secondary={blocked ? `Сначала включите раздел «${parent.title}»` : feature.about}
                  disabled={blocked}
                  onChange={(on) => features.change(feature.key, on)}
                />
              )
            })}
          </List>
        </Section>
      )}
      {sheetFeature && <PartsSheet features={features} feature={sheetFeature} onClose={() => setOpened(null)} />}
    </>
  )
}
