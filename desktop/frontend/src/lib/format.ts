export function duration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes))
  const hours = Math.floor(total / 60)
  const rest = total % 60
  if (hours === 0) return `${rest} мин`
  return rest === 0 ? `${hours} ч` : `${hours} ч ${rest} мин`
}

export function pomodoros(minutes: number): number {
  return Math.max(1, Math.round(minutes / 25))
}

export function plural(n: number, one: string, few: string, many: string): string {
  const d = Math.abs(n) % 100
  if (d > 10 && d < 20) return many
  const u = d % 10
  if (u === 1) return one
  return u > 1 && u < 5 ? few : many
}

export const count = (n: number, one: string, few: string, many: string): string => `${n} ${plural(n, one, few, many)}`

export const formatNumber = (v: number | undefined | null, digits = 0): string =>
  (v ?? 0).toLocaleString('ru-RU', { maximumFractionDigits: digits })

export const keptTogether = (text: string): string => text.replace(/ (?=[·—])/g, '\u00a0')
