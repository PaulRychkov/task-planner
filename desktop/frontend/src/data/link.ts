import { api, ApiError, type LinkStatus } from '../api'
import { useResource } from './resource'

export interface Link {
  waitingForFirst: boolean
  troubled: boolean
  trouble: string
  text: string
}

const MINUTE_MS = 60_000
const FRESH_MS = 2 * MINUTE_MS

async function loadLink(): Promise<LinkStatus | null> {
  try {
    return (await api.link()) ?? null
  } catch (error) {
    if (error instanceof ApiError) return null
    throw error
  }
}

function passed(ms: number): string {
  const minutes = Math.floor(ms / MINUTE_MS)
  if (minutes < 60) return `${minutes} мин`
  const hours = Math.floor(minutes / 60)
  return hours < 48 ? `${hours} ч` : `${Math.floor(hours / 24)} дн`
}

const TROUBLES: Record<string, string> = {
  unreachable: 'Нет связи',
  rejected: 'Сервер не принял ключ доступа',
  server: 'Сервер отвечает ошибкой',
}

export function describeLink(status: LinkStatus, now: number): Link {
  const last = Date.parse(status.last_ok)
  const never = Number.isNaN(last) || last <= 0
  const trouble = status.trouble ? (TROUBLES[status.trouble] ?? 'Обмен не прошёл') : ''
  if (never) {
    return { waitingForFirst: true, troubled: trouble !== '', trouble, text: trouble ? `${trouble}, данные ещё не загружены` : 'Загружаю данные с сервера' }
  }
  const age = Math.max(0, now - last)
  if (!trouble) return { waitingForFirst: false, troubled: false, trouble, text: age < FRESH_MS ? 'Обновлено только что' : `Обновлено ${passed(age)} назад` }
  const since = age < FRESH_MS ? 'последний обмен только что' : `последний обмен ${passed(age)} назад`
  return { waitingForFirst: false, troubled: true, trouble, text: `${trouble}, ${since}. Изменения сохранены здесь и уйдут сами` }
}

export function useLink(): Link | null {
  const { data } = useResource('link', loadLink)
  return data ? describeLink(data, Date.now()) : null
}
