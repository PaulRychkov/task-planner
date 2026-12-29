import { createLucideIcon } from 'lucide-react'

export const Barbell = createLucideIcon('Barbell', [
  ['path', { d: 'M2 10v4', key: 'left-cap' }],
  ['rect', { x: '4', y: '6', width: '4', height: '12', rx: '1.5', key: 'left-plate' }],
  ['path', { d: 'M8 12h8', key: 'bar' }],
  ['rect', { x: '16', y: '6', width: '4', height: '12', rx: '1.5', key: 'right-plate' }],
  ['path', { d: 'M22 10v4', key: 'right-cap' }],
])
