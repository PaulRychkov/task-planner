import type { Topic } from '../types'

export interface TopicNode {
  topic: Topic
  depth: number
  children: TopicNode[]
}

const byName = (a: TopicNode, b: TopicNode) => a.topic.name.localeCompare(b.topic.name, 'ru')

export function buildTopicTree(topics: Topic[]): TopicNode[] {
  const nodes = new Map<string, TopicNode>(topics.map((topic) => [topic.id, { topic, depth: 0, children: [] }]))
  const roots: TopicNode[] = []
  for (const node of nodes.values()) {
    const parent = node.topic.parent_id ? nodes.get(node.topic.parent_id) : undefined
    if (parent) parent.children.push(node)
    else roots.push(node)
  }
  const settle = (list: TopicNode[], depth: number) => {
    list.sort(byName)
    for (const node of list) {
      node.depth = depth
      settle(node.children, depth + 1)
    }
  }
  settle(roots, 0)
  return roots
}

export function flattenTopicTree(roots: TopicNode[]): TopicNode[] {
  return roots.flatMap((node) => [node, ...flattenTopicTree(node.children)])
}

export function topicWithDescendants(node: TopicNode): Set<string> {
  return new Set(flattenTopicTree([node]).map((n) => n.topic.id))
}

export function topicOptions(topics: Topic[], exclude?: Set<string>): { id: string; label: string }[] {
  return flattenTopicTree(buildTopicTree(topics))
    .filter((n) => !exclude?.has(n.topic.id))
    .map((n) => ({ id: n.topic.id, label: `${' '.repeat(n.depth)}${n.topic.name}` }))
}
