export type ClassPart = string | false | null | undefined

export const cn = (...parts: ClassPart[]): string => parts.filter(Boolean).join(' ')
