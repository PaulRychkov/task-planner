import type { ReactNode } from 'react'
import { useOnline } from '../data/connection'
import type { Resource } from '../data/resource'
import { Notice } from './Notice'
import { Skeleton } from './Skeleton'

interface AwaitProps<T> {
  resource: Resource<T>
  children: (data: T) => ReactNode
  rows?: number
}

export function Await<T>({ resource, children, rows }: AwaitProps<T>) {
  const online = useOnline()
  const { data, error, refetch } = resource
  const retry = () => void refetch()
  if (data === undefined) {
    if (error) {
      return (
        <Notice testid="load-error" actionLabel="Повторить" onAction={retry}>
          Не удалось загрузить: {error}
        </Notice>
      )
    }
    return <Skeleton rows={rows} />
  }
  return (
    <>
      {error && online && (
        <Notice testid="stale-notice" actionLabel="Обновить" onAction={retry}>
          Данные могли устареть: {error}
        </Notice>
      )}
      {children(data)}
    </>
  )
}
