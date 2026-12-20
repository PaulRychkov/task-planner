export interface Span {
  id: string
  start: number
  end: number
}

export interface Placed {
  id: string
  column: number
  columns: number
}

export function placeSpans(spans: Span[]): Placed[] {
  const sorted = [...spans].sort((a, b) => a.start - b.start || b.end - a.end)
  const placed: Placed[] = []
  let cluster: { id: string; column: number }[] = []
  let columnEnds: number[] = []
  let clusterEnd = -Infinity

  const closeCluster = () => {
    for (const item of cluster) placed.push({ ...item, columns: columnEnds.length })
    cluster = []
    columnEnds = []
  }

  for (const span of sorted) {
    if (span.start >= clusterEnd) closeCluster()
    let column = columnEnds.findIndex((end) => end <= span.start)
    if (column === -1) {
      column = columnEnds.length
      columnEnds.push(span.end)
    } else {
      columnEnds[column] = span.end
    }
    cluster.push({ id: span.id, column })
    clusterEnd = Math.max(clusterEnd, span.end)
  }
  closeCluster()
  return placed
}
