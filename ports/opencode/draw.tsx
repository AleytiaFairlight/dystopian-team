import { TextAttributes } from '@opentui/core'
import { For, Match, Show, Switch, createSignal } from 'solid-js'

import type { Drawn } from './elements'
import type { Theme } from './types'

export type Controls = {
  theme: Theme
  markdown: object
  focused: () => string
  isLive: () => boolean
  focus: (id: string) => void
  press: (node: Drawn) => void
  run: (work: () => unknown) => void
  typed: Map<string, string>
  openChoice: () => { id: string; at: number }
  pick: (node: Drawn, value: string) => void
}

type Part = { node: Drawn; ui: Controls; isRow: boolean; isOver: boolean }

type Style = { fg?: unknown; bg?: unknown; attributes: number }

type Option = { value: string; label: string }

type Area = { plainText: string; gotoBufferEnd: () => void }

const BORDERS: Record<string, string> = { round: 'rounded', single: 'single', double: 'double' }
const FIELD_ROWS = 6
const KEYS = [
  { name: 'return', action: 'submit' },
  { name: 'return', shift: true, action: 'newline' },
]

export const scrollId = (id: string) => `forum:${id}`

const colourOf = ({ theme }: Controls, name?: string) => {
  if (!name) return undefined
  const named: Record<string, unknown> = {
    suggestion: theme.text.feedback.info.base,
    success: theme.text.feedback.success.base,
    warning: theme.text.feedback.warning.base,
    error: theme.text.feedback.error.base,
    userMessageBackground: theme.background.raised.max,
  }
  return named[name] ?? name
}

const boxStyle = ({ node, ui, isRow }: Part) => {
  const { props } = node
  const border = BORDERS[props.borderStyle ?? '']
  const gap = Number(props.gap ?? 0)
  const paddingX = Number(props.paddingX ?? 0)
  return {
    flexDirection: props.flexDirection ?? 'row',
    flexShrink: props.flexShrink ?? (isRow ? 1 : 0),
    flexGrow: Number(props.flexGrow ?? 0),
    flexWrap: props.flexWrap ?? 'no-wrap',
    rowGap: gap,
    columnGap: Number(props.columnGap ?? gap),
    paddingLeft: paddingX,
    paddingRight: paddingX,
    marginTop: Number(props.marginTop ?? 0),
    marginBottom: Number(props.marginBottom ?? 0),
    position: props.position ?? 'relative',
    top: props.top,
    left: props.left,
    width: props.width ?? 'auto',
    ...(border
      ? { borderStyle: border, borderColor: colourOf(ui, props.borderColor), border: true }
      : { border: false }),
    backgroundColor: colourOf(ui, props.backgroundColor) ?? 'transparent',
    zIndex: props.position === 'absolute' ? 10 : 0,
  }
}

const styleOf = (ui: Controls, props: Drawn['props'], outer: Style): Style => ({
  fg: colourOf(ui, props.color) ?? (props.dimColor ? ui.theme.text.muted : outer.fg),
  bg: colourOf(ui, props.backgroundColor) ?? outer.bg,
  attributes:
    outer.attributes |
    (props.bold ? TextAttributes.BOLD : 0) |
    (props.italic ? TextAttributes.ITALIC : 0),
})

function Words(props: { nodes: Drawn[]; ui: Controls; style: Style }) {
  return (
    <For each={props.nodes}>
      {node => (
        <Show
          when={node.kind === 'Chars'}
          fallback={
            <Words
              nodes={node.children}
              ui={props.ui}
              style={styleOf(props.ui, node.props, props.style)}
            />
          }
        >
          <span style={{ ...props.style }}>{node.props.value}</span>
        </Show>
      )}
    </For>
  )
}

function Line(props: Part) {
  const isCut = () => String(props.node.props.wrap ?? '').startsWith('truncate')
  const style = () =>
    styleOf(props.ui, props.node.props, { fg: props.ui.theme.text.base, attributes: 0 })
  return (
    <text
      flexShrink={props.isRow ? 1 : 0}
      wrapMode={isCut() ? 'none' : 'word'}
      truncate={isCut()}
      fg={style().fg}
    >
      <Words nodes={props.node.children} ui={props.ui} style={style()} />
    </text>
  )
}

function Frame(props: Part) {
  const [isOver, setOver] = createSignal(false)
  const hasCard = () => props.node.children.some(child => child.props.hover)
  const isShown = () =>
    props.node.props.display !== 'none' || (!!props.node.props.hover && props.isOver)
  return (
    <box
      {...boxStyle(props)}
      visible={isShown()}
      onMouseOver={() => hasCard() && setOver(true)}
      onMouseOut={() => setOver(false)}
    >
      <For each={props.node.children}>
        {child => (
          <Draw
            node={child}
            ui={props.ui}
            isRow={(props.node.props.flexDirection ?? 'row') === 'row'}
            isOver={isOver()}
          />
        )}
      </For>
    </box>
  )
}

function Press(props: Part) {
  const [isOver, setOver] = createSignal(false)
  const back = () => {
    const { action } = props.ui.theme.background
    if (props.ui.focused() === props.node.id && props.ui.isLive()) return action.primary.focused
    if (isOver()) return action.primary.hovered
    return props.node.props.plain ? 'transparent' : props.ui.theme.background.raised.high
  }
  return (
    <box
      id={scrollId(props.node.id)}
      flexDirection="row"
      flexShrink={props.isRow ? 1 : 0}
      alignSelf="flex-start"
      paddingX={props.node.props.plain ? 0 : 1}
      backgroundColor={back()}
      onMouseOver={() => setOver(true)}
      onMouseOut={() => setOver(false)}
      onMouseUp={() => props.ui.press(props.node)}
    >
      <For each={props.node.children}>
        {child => <Draw node={child} ui={props.ui} isRow isOver={isOver()} />}
      </For>
    </box>
  )
}

function Field(props: Part) {
  let area: Area | undefined
  const id = () => props.node.id
  const isOn = () => props.ui.focused() === id() && props.ui.isLive()
  const changed = () => {
    const value = area?.plainText ?? ''
    if ((props.ui.typed.get(id()) ?? '') === value) return
    props.ui.typed.set(id(), value)
    const { onInput } = props.node.props
    if (onInput) props.ui.run(() => onInput(value))
  }
  return (
    <box id={scrollId(id())} flexDirection="row" flexShrink={0} flexGrow={1} gap={1}>
      <Show when={props.node.props.label}>
        <text flexShrink={0} fg={props.ui.theme.text.muted}>
          {props.node.props.label}
        </text>
      </Show>
      <box
        flexGrow={1}
        flexShrink={1}
        paddingX={1}
        backgroundColor={props.ui.theme.background.raised.high}
        onMouseUp={() => props.ui.focus(id())}
      >
        <textarea
          ref={(found: Area) => {
            area = found
            queueMicrotask(() => found.gotoBufferEnd())
          }}
          initialValue={props.ui.typed.get(id()) ?? props.node.props.value ?? ''}
          placeholder={props.node.props.placeholder}
          minHeight={1}
          maxHeight={FIELD_ROWS}
          wrapMode="word"
          focused={isOn()}
          keyBindings={KEYS}
          onContentChange={changed}
          onSubmit={() => {
            const value = area?.plainText ?? ''
            props.ui.run(() => props.node.props.onSubmit?.(value))
          }}
        />
      </box>
    </box>
  )
}

function Choice(props: Part) {
  const options = (): Option[] => props.node.props.options ?? []
  const current = () =>
    options().find(one => one.value === props.node.props.value)?.label ?? props.node.props.value
  const isOpen = () => props.ui.openChoice().id === props.node.id
  const isOn = () => props.ui.focused() === props.node.id && props.ui.isLive()
  const lit = (isLit: boolean) =>
    isLit ? props.ui.theme.background.action.primary.focused : 'transparent'
  return (
    <box id={scrollId(props.node.id)} flexDirection="column" flexShrink={0}>
      <box
        alignSelf="flex-start"
        backgroundColor={lit(isOn() && !isOpen())}
        onMouseUp={() => props.ui.press(props.node)}
      >
        <text
          fg={props.ui.theme.text.base}
        >{`${props.node.props.label}: ${current()} ${isOpen() ? '▴' : '▾'}`}</text>
      </box>
      <Show when={isOpen()}>
        <For each={options()}>
          {(option, at) => (
            <box
              paddingX={2}
              flexShrink={0}
              backgroundColor={lit(props.ui.openChoice().at === at())}
              onMouseUp={() => props.ui.pick(props.node, option.value)}
            >
              <text fg={props.ui.theme.text.base}>{option.label}</text>
            </box>
          )}
        </For>
      </Show>
    </box>
  )
}

function Picture(props: Part) {
  return (
    <box flexShrink={0}>
      <image
        source={props.node.props.source?.file}
        width={props.node.props.columns}
        height={props.node.props.rows}
      />
    </box>
  )
}

function Prose(props: Part) {
  return (
    <box flexDirection="column" flexShrink={props.isRow ? 1 : 0}>
      <markdown content={props.node.props.text} syntaxStyle={props.ui.markdown} />
    </box>
  )
}

export function Draw(props: Part) {
  return (
    <Switch>
      <Match when={props.node.kind === 'Box'}>
        <Frame {...props} />
      </Match>
      <Match when={props.node.kind === 'Text'}>
        <Line {...props} />
      </Match>
      <Match when={props.node.kind === 'Chars'}>
        <text fg={props.ui.theme.text.base}>{props.node.props.value}</text>
      </Match>
      <Match when={props.node.kind === 'Button'}>
        <Press {...props} />
      </Match>
      <Match when={props.node.kind === 'Input'}>
        <Field {...props} />
      </Match>
      <Match when={props.node.kind === 'Select'}>
        <Choice {...props} />
      </Match>
      <Match when={props.node.kind === 'Image'}>
        <Picture {...props} />
      </Match>
      <Match when={props.node.kind === 'Markdown'}>
        <Prose {...props} />
      </Match>
    </Switch>
  )
}
