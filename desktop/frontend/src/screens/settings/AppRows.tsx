import { CircleAlert, Cloud, CloudOff, Info, Monitor, Power, RefreshCw, Smartphone, X } from 'lucide-react'
import { useLink } from '../../data/link'
import { androidHost, hasLifecycle, needsAttention, usePhoneChecks, type LifecycleControl, type PhoneCheck } from '../../lifecycle'
import { Button, List, Row, Section, Switch } from '../../ui'

function CheckRow({ check }: { check: PhoneCheck }) {
  return (
    <Row
      testid={`check-${check.id}`}
      leading={
        needsAttention(check) ? (
          <CircleAlert size={20} className="text-danger" aria-hidden />
        ) : (
          <Info size={20} className="text-muted" aria-hidden />
        )
      }
      title={check.title}
      secondary={check.detail}
      wrap
      trailing={
        check.action ? (
          <Button variant="text" className="mr-2 shrink-0" onClick={() => androidHost?.openCheck(check.id)}>
            {check.action}
          </Button>
        ) : undefined
      }
    />
  )
}

export function PhoneProblems() {
  const checks = usePhoneChecks()
  const problems = checks.filter(needsAttention)
  if (problems.length === 0) return null
  return (
    <Section title="Требует внимания" count={problems.length} testid="checks-section">
      <List>
        {problems.map((check) => (
          <CheckRow key={check.id} check={check} />
        ))}
      </List>
    </Section>
  )
}

export function PhoneNotes() {
  const notes = usePhoneChecks().filter((check) => check.state === 'warn' || check.state === 'unknown')
  if (notes.length === 0) return null
  return (
    <Section title="К сведению" testid="notes-section">
      <List>
        {notes.map((check) => (
          <CheckRow key={check.id} check={check} />
        ))}
      </List>
    </Section>
  )
}

function LinkRow() {
  const link = useLink()
  if (!link || androidHost) return null
  const Icon = link.troubled ? CloudOff : Cloud
  return <Row testid="link-row" leading={<Icon size={20} aria-hidden />} title="Обмен с сервером" secondary={link.text} wrap />
}

export function AppRows({ lifecycle }: { lifecycle: LifecycleControl }) {
  if (!hasLifecycle) return null
  const { selfRestore, change, ask, close } = lifecycle
  const closing = androidHost ? 'смахнуть или закрыть приложение' : 'нажать крестик'
  return (
    <Section title="Приложение" testid="app-section">
      <List>
        <Row
          leading={androidHost ? <Smartphone size={20} aria-hidden /> : <Monitor size={20} aria-hidden />}
          title="Работать в фоне"
          wrap
          secondary={
            selfRestore
              ? `Если ${closing}, приложение останется в фоне и само включится после выгрузки`
              : `Если ${closing}, появится вопрос, и после подтверждения приложение само не вернётся`
          }
          trailing={<Switch checked={selfRestore} onChange={change} label="Работать в фоне" testid="self-restore" />}
        />
        <LinkRow />
        <Row testid="app-close" leading={<X size={20} aria-hidden />} title={androidHost ? 'Закрыть приложение' : 'Закрыть окно'} onPress={close} />
        <Row testid="app-exit" leading={<Power size={20} className="text-danger" aria-hidden />} title="Выключить полностью" onPress={() => ask('exit')} />
        {androidHost && (
          <Row leading={<RefreshCw size={20} aria-hidden />} title="Адрес синхронизации" secondary="Откроется экран настройки связи" onPress={() => androidHost?.openSync()} chevron />
        )}
      </List>
    </Section>
  )
}
