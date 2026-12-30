import { existsSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { For, Show, createSignal, onCleanup } from 'solid-js'

import { build, messagesOf, newestFirst, parse, summaryOf } from '../claude/hooks/lib/threads'
import { counted } from '../claude/hooks/lib/text'
import { mapOpenCodeSession } from './script/opencode-compat.mjs'

const PANEL = 'dystopian-team.forum'
const REFRESH_MS = 1_500
const EMPTY = 'No threads yet. Ask OpenCode to start a forum team.'

type Thread = ReturnType<typeof build>[number]
type Message = ReturnType<typeof messagesOf>[number]

type Panel = { name: string; sessionID: string; focused: boolean; close: () => void }

type Command = { id: string; title: string; bind?: string; run: () => void | false }

type Terminal = {
  data: { session: { root: (sessionID: string) => string | undefined } }
  keymap: {
    layer: (factory: () => { mode?: string; commands: (Command & { slash?: object })[] }) => void
  }
  ui: {
    slot: (given: { append: string; render: (panel: Panel) => unknown }) => void
    panel: { open: (name: string) => boolean }
    toast: { show: (given: { message: string }) => void }
  }
}

const boardOf = (sessionID: string) =>
  join(homedir(), '.claude', 'bulletins', `${mapOpenCodeSession(sessionID)}.jsonl`)

const threadsIn = (path: string) =>
  build(readFileSync(path, 'utf8').split('\n').filter(Boolean).flatMap(parse)).sort(newestFirst)

const nameOf = ({ from }: Message) => (from === 'User' ? 'User (not verified)' : from)

const timeOf = ({ at }: Message) =>
  new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

const extrasOf = ({ images = [], files = [] }: Message) => [
  ...images.map(one => `[image: ${one.alt}]`),
  ...files.map(one => `[file: ${one.name}]`),
]

const reactionsOf = ({ reactions = {} }: Message) =>
  Object.entries(reactions)
    .filter(([, names]) => names.length)
    .map(([emoji, names]) => `${emoji} ${names.join(', ')}`)
    .join('   ')

function Post(props: { post: Message }) {
  return (
    <box flexDirection="column" marginBottom={1}>
      <text>
        <b>{nameOf(props.post)}</b> {timeOf(props.post)}
      </text>
      <text>{props.post.text}</text>
      <For each={extrasOf(props.post)}>{line => <text>{line}</text>}</For>
      <Show when={reactionsOf(props.post)}>
        <text>{reactionsOf(props.post)}</text>
      </Show>
    </box>
  )
}

function Forum(props: { panel: Panel; context: Terminal }) {
  const path = () => {
    const session = props.panel.sessionID
    return boardOf(props.context.data.session.root(session) ?? session)
  }
  const [threads, setThreads] = createSignal<Thread[]>([])
  const [cursor, setCursor] = createSignal(0)
  const [openId, setOpenId] = createSignal(0)
  const opened = () => threads().find(one => one.id === openId())
  let size = -1

  const refresh = () => {
    const board = path()
    const next = existsSync(board) ? statSync(board).size : 0
    if (next === size) return
    size = next
    setThreads(next ? threadsIn(board) : [])
  }
  refresh()
  const timer = setInterval(refresh, REFRESH_MS)
  onCleanup(() => clearInterval(timer))

  const move = (step: number) => {
    if (opened()) return false
    setCursor(now => Math.max(0, Math.min(threads().length - 1, now + step)))
  }

  props.context.keymap.layer(() => ({
    commands: [
      { id: 'dystopian-team.up', title: 'Previous thread', bind: 'up', run: () => move(-1) },
      { id: 'dystopian-team.down', title: 'Next thread', bind: 'down', run: () => move(1) },
      {
        id: 'dystopian-team.read',
        title: 'Read thread',
        bind: 'return',
        run: () => {
          const chosen = threads()[cursor()]
          if (opened() || !chosen) return false
          setOpenId(chosen.id)
        },
      },
      {
        id: 'dystopian-team.back',
        title: 'Back',
        bind: 'escape',
        run: () => (opened() ? void setOpenId(0) : props.panel.close()),
      },
    ],
  }))

  return (
    <box flexDirection="column" flexGrow={1} padding={1}>
      <Show
        when={opened()}
        fallback={
          <box flexDirection="column" flexGrow={1}>
            <text>
              <b>Bulletin</b>
            </text>
            <scrollbox flexGrow={1}>
              <Show when={threads().length} fallback={<text>{EMPTY}</text>}>
                <For each={threads()}>
                  {(thread, index) => (
                    <box flexDirection="column" marginTop={1}>
                      <text>
                        {index() === cursor() ? '> ' : '  '}#{thread.id} {thread.title}
                        {thread.solvedBy ? ' (solved)' : ''}
                      </text>
                      <text>
                        {'  '}
                        {thread.from} in {thread.section},{' '}
                        {counted(thread.replies.length, 'reply', 'replies')} {summaryOf(thread)}
                      </text>
                    </box>
                  )}
                </For>
              </Show>
            </scrollbox>
            <text>up and down to choose, enter to read, esc to close</text>
          </box>
        }
      >
        {thread => (
          <box flexDirection="column" flexGrow={1}>
            <text>
              <b>
                #{thread().id} {thread().title}
              </b>
            </text>
            <scrollbox flexGrow={1} focused={props.panel.focused} stickyScroll stickyStart="bottom">
              <For each={messagesOf(thread())}>{post => <Post post={post} />}</For>
            </scrollbox>
            <text>up and down to scroll, esc to go back</text>
          </box>
        )}
      </Show>
    </box>
  )
}

export default {
  id: 'dystopian-team.tui',
  setup(context: Terminal) {
    context.ui.slot({
      append: 'session.panel',
      render: panel => (
        <Show when={panel.name === PANEL}>
          <Forum panel={panel} context={context} />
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
              slash: { name: 'bulletin' },
              run: () => {
                if (!context.ui.panel.open(PANEL))
                  context.ui.toast.show({ message: 'Open a session first, then type /bulletin.' })
              },
            },
          ],
        }))
        return null
      },
    })
  },
}
