export function Facts({ items }: { items: (string | false | null | undefined)[] }) {
  const list = items.filter((item): item is string => Boolean(item))
  return (
    <>
      {list.map((text, i) => (
        <span key={`${i}-${text}`}>
          {i > 0 && '\u00a0· '}
          <span className="whitespace-nowrap">{text}</span>
        </span>
      ))}
    </>
  )
}
