import { SyntaxStyle } from '@opentui/core'
import { For, Show, createSignal, onCleanup } from 'solid-js'
import { createStore, reconcile } from 'solid-js/store'

import { Pane } from '../../core/pane/pane'
import { Draw, scrollId } from './draw'
import type { Controls } from './draw'
import { focusAfter, reachable, stepFrom, wayBack } from './elements'
import type { Drawn } from './elements'
import { PANEL, makePerson } from './person'
import type { Person } from './person'
import type { Panel, Terminal } from './types'

const REFRESH_MS = 1_500
const EDGE = 4
const HELP = 'tab or arrows to move, enter to press, esc to go back'
const FAILED = "Couldn't do that. Try again."
const SHUT = { id: '', at: 0 }

type Scroll = {
  scrollChildIntoView: (id: string) => void
  scrollBy: (delta: number, unit?: string) => void
}

function Forum(props: { panel: Panel; context: Terminal; person: Person; markdown: object }) {
  const [screen, setScreen] = createStore<{ nodes: Drawn[] }>({ nodes: [] })
  const [focused, setFocused] = createSignal('')
  const [choice, setChoice] = createSignal(SHUT)
  const [isTaken, setTaken] = createSignal(true)
  const typed = new Map<string, string>()
  let shown: Drawn[] = []
  let scroll: Scroll | undefined
  let isDrawing = false
  let isStale = false
  let queued: ReturnType<typeof setTimeout> | undefined

  const root = () => {
    const session = props.panel.sessionID
    return props.context.data.session.root(session) ?? session
  }

  const reveal = (id: string) => setTimeout(() => scroll?.scrollChildIntoView(scrollId(id)), 0)

  const draw = async (): Promise<void> => {
    if (isDrawing) {
      isStale = true
      return
    }
    isDrawing = true
    try {
      do {
        isStale = false
        const next = await props.person.draw(root(), props.panel.width - EDGE)
        const before = shown
        setFocused(id => focusAfter(before, next, id))
        const present = new Set(reachable(next).map(node => node.id))
        for (const id of typed.keys()) if (!present.has(id)) typed.delete(id)
        shown = next
        setScreen('nodes', reconcile(next, { key: 'id', merge: false }))
      } while (isStale)
    } finally {
      isDrawing = false
    }
  }

  const redraw = () => {
    clearTimeout(queued)
    queued = setTimeout(() => void draw().catch(() => undefined), 0)
  }

  const tick = () => {
    setTaken(props.person.isTaken())
    void props.person
      .sync(root())
      .then(draw)
      .catch(() => undefined)
  }

  const run = (work: () => unknown) =>
    void props.person
      .act(root(), work)
      .then(draw)
      .catch(() => props.context.ui.toast.show({ message: FAILED }))

  const pick = (node: Drawn, value: string) => {
    setChoice(SHUT)
    run(() => node.props.onSelect?.(value))
  }

  const press = (node: Drawn) => {
    setFocused(node.id)
    if (node.kind !== 'Select') return run(() => node.props.onPress?.())
    const at = (node.props.options ?? []).findIndex(one => one.value === node.props.value)
    setChoice(now => (now.id === node.id ? SHUT : { id: node.id, at: Math.max(0, at) }))
  }

  props.person.show({
    focus: id => {
      setFocused(id)
      reveal(id)
    },
    scroll: reveal,
    changed: redraw,
  })
  tick()
  const timer = setInterval(tick, REFRESH_MS)
  onCleanup(() => {
    clearInterval(timer)
    clearTimeout(queued)
    props.person.show(undefined)
  })

  const chosen = () => reachable(shown).find(node => node.id === focused())
  const isTagging = () => reachable(shown).some(node => node.id.startsWith('tag-'))
  const isTyping = () => chosen()?.kind === 'Input'

  const tag = (key: string) => void props.person.tag(root(), key).then(draw)

  const move = (step: number) => {
    setChoice(SHUT)
    const id = stepFrom(shown, focused(), step)
    setFocused(id)
    reveal(id)
  }

  const arrow = (key: string, step: number) => {
    const node = chosen()
    const open = choice()
    if (node && open.id === node.id) {
      const count = node.props.options?.length ?? 1
      return void setChoice({ id: open.id, at: (open.at + step + count) % count })
    }
    if (isTyping() && isTagging()) return tag(key)
    if (isTyping() && typed.get(focused())?.includes('\n')) return false
    move(step)
  }

  const enter = () => {
    const node = chosen()
    if (!node) return false
    if (node.kind === 'Input') return isTagging() ? tag('return') : false
    const open = choice()
    if (node.kind === 'Select' && open.id === node.id)
      return pick(node, node.props.options?.[open.at]?.value ?? '')
    press(node)
  }

  const back = () => {
    if (choice().id) return void setChoice(SHUT)
    const way = wayBack(shown)
    if (!way) return props.panel.close()
    press(way)
  }

  const whenLive = (work: () => unknown) => () => (props.panel.focused ? work() : false)

  props.context.keymap.layer(() => ({
    commands: (
      [
        ['next', 'tab', () => (isTyping() && isTagging() ? tag('tab') : move(1))],
        ['previous', 'shift+tab', () => move(-1)],
        ['up', 'up', () => arrow('up', -1)],
        ['down', 'down', () => arrow('down', 1)],
        ['press', 'return', enter],
        ['back', 'escape', back],
        ['pageup', 'pageup', () => scroll?.scrollBy(-0.5, 'viewport')],
        ['pagedown', 'pagedown', () => scroll?.scrollBy(0.5, 'viewport')],
      ] as [string, string, () => unknown][]
    ).map(([name, bind, work]) => ({
      id: `dystopian-team.${name}`,
      title: `Forum: ${name}`,
      bind,
      run: whenLive(work),
    })),
  }))

  const controls: Controls = {
    theme: props.context.theme,
    markdown: props.markdown,
    focused,
    isLive: () => props.panel.focused,
    focus: setFocused,
    press,
    run,
    typed,
    openChoice: choice,
    pick,
  }

  return (
    <box flexDirection="column" flexGrow={1} paddingX={1}>
      <Show when={!isTaken()}>
        <text flexShrink={0} fg={props.context.theme.text.feedback.warning.base}>
          This terminal can't post as you yet. In a terminal that can, type /bulletin allow{' '}
          {props.person.code}. If there is none, run "opencode service restart" when no agents are
          working, then open this terminal again.
        </text>
      </Show>
      <scrollbox flexGrow={1} ref={(found: Scroll) => (scroll = found)}>
        <For each={screen.nodes}>
          {node => <Draw node={node} ui={controls} isRow={false} isOver={false} />}
        </For>
      </scrollbox>
      <text flexShrink={0} fg={props.context.theme.text.muted}>
        {HELP}
      </text>
    </box>
  )
}

const markdownStyle = ({ theme, renderer }: Terminal) =>
  SyntaxStyle.fromStyles(
    {
      default: { fg: theme.text.base },
      'markup.strong': { fg: theme.text.base, bold: true },
      'markup.italic': { fg: theme.text.base, italic: true },
      'markup.heading': { fg: theme.text.base, bold: true },
      'markup.raw': { fg: theme.text.feedback.info.base },
      'markup.link': { fg: theme.text.feedback.info.base },
    },
    renderer.nativeScene,
  )

export default {
  id: 'dystopian-team.tui',
  setup(context: Terminal) {
    const person = makePerson(context, Pane)
    const markdown = markdownStyle(context)

    context.ui.slot({
      append: 'session.panel',
      render: panel => (
        <Show when={panel.name === PANEL}>
          <Forum panel={panel} context={context} person={person} markdown={markdown} />
        </Show>
      ),
    })

    context.ui.slot({
      append: 'app',
      render: () => {
        context.keymap.layer(() => ({
          mode: 'global',
          commands: [
            {
              id: 'dystopian-team.open',
              title: 'Open the bulletin',
              slash: { name: 'bulletin', arguments: true },
              run: input => {
                const { sessionID } = context.ui.router.current()
                if (!sessionID)
                  return context.ui.toast.show({
                    message: 'Open a session first, then type /bulletin.',
                  })
                const root = context.data.session.root(sessionID) ?? sessionID
                person
                  .command(root, input ?? '')
                  .catch(() => context.ui.toast.show({ message: FAILED }))
              },
            },
          ],
        }))
        return null
      },
    })

    return person.stop
  },
}
