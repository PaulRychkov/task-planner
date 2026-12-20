import { ApiError } from '../api'

const KNOWN_MESSAGES: [RegExp, string][] = [
  [/due must not be earlier than start_date/, 'срок раньше даты начала'],
  [/title is required/, 'не заполнено название'],
  [/cannot complete|cannot skip|cannot log progress/, 'действие уже недоступно, обновите экран'],
  [/topic not found/, 'тема не найдена'],
]

export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    const known = KNOWN_MESSAGES.find(([pattern]) => pattern.test(error.message))
    if (known) return known[1]
    if (error.code === 'not_found') return 'запись не найдена'
    if (error.code === 'conflict') return 'действие уже недоступно, обновите экран'
    if (error.code === 'validation') return 'проверьте введённые данные'
    return 'ошибка на сервере'
  }
  if (error instanceof TypeError) return 'нет связи с сервером'
  return error instanceof Error ? error.message : String(error)
}
