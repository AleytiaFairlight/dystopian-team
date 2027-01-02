export type Props = {
  value?: string
  label?: string
  placeholder?: string
  text?: string
  wrap?: string
  color?: string
  backgroundColor?: string
  borderColor?: string
  borderStyle?: string
  display?: string
  hover?: object
  flexDirection?: string
  flexShrink?: number
  position?: string
  gap?: number
  columnGap?: number
  paddingX?: number
  marginTop?: number
  marginBottom?: number
  flexGrow?: number
  flexWrap?: string
  top?: number
  left?: number
  width?: number
  plain?: boolean
  autoFocus?: boolean
  bold?: boolean
  italic?: boolean
  dimColor?: boolean
  rows?: number
  columns?: number
  source?: { file: string }
  options?: { value: string; label: string }[]
  onPress?: () => unknown
  onInput?: (value: string) => unknown
  onSubmit?: (value: string) => unknown
  onSelect?: (value: string) => unknown
  [name: string]: unknown
}

export type Drawn = {
  id: string
  kind: string
  props: Props
  children: Drawn[]
}

type Element = { kind: string; props: Record<string, unknown> }

const element = (kind: string) => (props: Record<string, unknown>) => ({ kind, props })

export const ELEMENTS = {
  Box: element('Box'),
  Text: element('Text'),
  Button: element('Button'),
  Input: element('Input'),
  Select: element('Select'),
  Markdown: element('Markdown'),
  Image: element('Image'),
}

const BACK = ['stage-back', 'cancel', 'back']
const PRESSED = ['Button', 'Input', 'Select']

const listed = (node: unknown): (Element | string | number)[] => {
  if (Array.isArray(node)) return node.flatMap(listed)
  if (typeof node === 'function') return listed(node())
  if (node === null || node === undefined || node === '' || typeof node === 'boolean') return []
  return [node as Element | string | number]
}

export function settle(tree: unknown): Drawn[] {
  return listed(tree).map((one, place) => {
    if (typeof one !== 'object')
      return { id: `chars.${place}`, kind: 'Chars', props: { value: String(one) }, children: [] }
    const { children, key, ...props } = one.props
    const id = key === undefined ? `${one.kind}.${place}` : String(key)
    return { id, kind: one.kind, props, children: settle(children) }
  })
}

export const reachable = (nodes: Drawn[]): Drawn[] =>
  nodes.flatMap(node => {
    if (node.props.display === 'none') return []
    return PRESSED.includes(node.kind) ? [node] : reachable(node.children)
  })

export function stepFrom(nodes: Drawn[], id: string, step: number): string {
  const ids = reachable(nodes).map(node => node.id)
  if (ids.length === 0) return ''
  const at = ids.indexOf(id)
  if (at < 0) return ids[step > 0 ? 0 : ids.length - 1]!
  return ids[(at + step + ids.length) % ids.length]!
}

export const wayBack = (nodes: Drawn[]): Drawn | undefined => {
  const found = reachable(nodes)
  return BACK.map(id => found.find(node => node.id === id)).find(Boolean)
}

export function focusAfter(before: Drawn[], after: Drawn[], id: string): string {
  const known = new Set(reachable(before).map(node => node.id))
  const fresh = reachable(after).find(node => node.props.autoFocus && !known.has(node.id))
  return fresh?.id ?? id
}
