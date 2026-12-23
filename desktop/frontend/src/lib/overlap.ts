export interface Span {
  id: string
  start: number
  end: number
}

export interface Edge {
  share: number
  px: number
}

export interface Cover {
  start: number
  end: number
}

export interface Placed {
  id: string
  left: Edge
  width: Edge
  depth: number
  covers: Cover[]
  textShare: number
  nextStart: number | null
}

const TITLE_CLEARANCE_MINUTES = 30
const BACKGROUND_RATIO = 3
const NEST_STEP_PX = 14
const HOST_TEXT_SHARE = 0.45

interface Column {
  id: string
  column: number
  columns: number
}

interface Node {
  span: Span
  host: Node | null
  children: Node[]
  reach: number
}

interface Frame {
  left: Edge
  width: Edge
}

function columnsOf(spans: Span[]): Map<string, Column> {
  const sorted = [...spans].sort((a, b) => a.start - b.start || b.end - a.end)
  const placed = new Map<string, Column>()
  let cluster: { id: string; column: number }[] = []
  let columnEnds: number[] = []
  let clusterEnd = -Infinity

  const closeCluster = () => {
    for (const item of cluster) placed.set(item.id, { ...item, columns: columnEnds.length })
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

function liesOn(block: Span, host: Span): boolean {
  if (block.start >= host.end) return false
  const contained = block.end <= host.end
  const hostLength = host.end - host.start
  if (block.start - host.start >= TITLE_CLEARANCE_MINUTES) return contained || (host.end - block.start) * BACKGROUND_RATIO <= hostLength
  return contained && hostLength >= (block.end - block.start) * BACKGROUND_RATIO
}

function innermost(candidates: Node[]): Node | null {
  return candidates.reduce<Node | null>((best, node) => {
    if (!best) return node
    const later = node.span.start - best.span.start
    const shorter = best.span.end - best.span.start - (node.span.end - node.span.start)
    return later > 0 || (later === 0 && shorter > 0) ? node : best
  }, null)
}

function forest(spans: Span[]): Node[] {
  const nodes: Node[] = []
  for (const span of [...spans].sort((a, b) => a.start - b.start || b.end - a.end)) {
    const host = innermost(nodes.filter((node) => liesOn(span, node.span)))
    const node: Node = { span, host, children: [], reach: span.end }
    host?.children.push(node)
    nodes.push(node)
  }
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i]
    if (node.host) node.host.reach = Math.max(node.host.reach, node.reach)
  }
  return nodes.filter((node) => !node.host)
}

function slice(frame: Frame, column: number, columns: number): Frame {
  return {
    left: { share: frame.left.share + (column * frame.width.share) / columns, px: frame.left.px + (column * frame.width.px) / columns },
    width: { share: frame.width.share / columns, px: frame.width.px / columns },
  }
}

function stepped(cell: Frame): Frame {
  return { left: { share: cell.left.share, px: cell.left.px + NEST_STEP_PX }, width: { share: cell.width.share, px: cell.width.px - NEST_STEP_PX } }
}

function beside(cell: Frame): Frame {
  const rest = 1 - HOST_TEXT_SHARE
  return {
    left: { share: cell.left.share + cell.width.share * HOST_TEXT_SHARE, px: cell.left.px + cell.width.px * HOST_TEXT_SHARE },
    width: { share: cell.width.share * rest, px: cell.width.px * rest },
  }
}

function coversOf(node: Node): Cover[] {
  const merged: Cover[] = []
  for (const { span, reach } of [...node.children].sort((a, b) => a.span.start - b.span.start)) {
    const last = merged[merged.length - 1]
    if (last && span.start <= last.end) last.end = Math.max(last.end, reach)
    else merged.push({ start: span.start, end: reach })
  }
  return merged
}

function arrange(group: Node[], frame: Frame, depth: number, out: Placed[]): void {
  const columns = columnsOf(group.map((node) => ({ id: node.span.id, start: node.span.start, end: node.reach })))
  for (const node of group) {
    const { column, columns: count } = columns.get(node.span.id)!
    const cell = slice(frame, column, count)
    const startsTogether = node.children.some((child) => child.span.start - node.span.start < TITLE_CLEARANCE_MINUTES)
    out.push({
      id: node.span.id,
      left: cell.left,
      width: cell.width,
      depth,
      covers: startsTogether ? [] : coversOf(node),
      textShare: startsTogether ? HOST_TEXT_SHARE : 1,
      nextStart: null,
    })
    if (node.children.length > 0) arrange(node.children, startsTogether ? beside(cell) : stepped(cell), depth + 1, out)
  }
}

export function layoutSpans(spans: Span[]): Placed[] {
  const out: Placed[] = []
  arrange(forest(spans), { left: { share: 0, px: 0 }, width: { share: 1, px: 0 } }, 0, out)
  const starts = spans.map((span) => span.start).sort((a, b) => a - b)
  const endOf = new Map(spans.map((span) => [span.id, span.end]))
  return out.map((placed) => ({ ...placed, nextStart: starts.find((start) => start >= endOf.get(placed.id)!) ?? null }))
}

export const cssEdge = (edge: Edge, gapPx = 0): string => `calc(${edge.share * 100}% + ${edge.px + gapPx}px)`
