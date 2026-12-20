import { useState } from 'react'
import type { FeatureSwitches } from '../../features'
import type { Feature } from '../../wellness'
import { List, Row, Section, Sheet, SwitchRow } from '../../ui'

const BOT_KEYS = ['sport.survey', 'nutrition.advice']

const partsOf = (features: FeatureSwitches, feature: Feature): Feature[] =>
  features.list.filter((part) => part.parent === feature.key && !BOT_KEYS.includes(part.key))

function PartsSheet({ features, feature, onClose }: { features: FeatureSwitches; feature: Feature; onClose: () => void }) {
  return (
    <Sheet title={feature.title} onClose={onClose} size="form" testid="feature-parts-sheet">
      <List className="mb-4 border-x-0 md:rounded-none md:border-x-0">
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
              <SwitchRow
                key={feature.key}
                title={feature.title}
                secondary={feature.about}
                checked={feature.on}
                onChange={(on) => features.change(feature.key, on)}
                testid={`feature-${feature.key}`}
              />,
              ...(feature.on && parts.length > 0
                ? [
                    <Row
                      key={`${feature.key}-parts`}
                      testid={`feature-parts-${feature.key}`}
                      dense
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
                <SwitchRow
                  key={feature.key}
                  title={feature.title}
                  secondary={blocked ? `Сначала включите раздел «${parent.title}»` : feature.about}
                  checked={feature.on}
                  disabled={blocked}
                  onChange={(on) => features.change(feature.key, on)}
                  testid={`feature-${feature.key}`}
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
