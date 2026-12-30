import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { For, Show, createSignal, onCleanup } from 'solid-js'

import {
  build,
  keyLines,
  messagesOf,
  newestFirst,
  parse,
  shoutsOf,
  summaryOf,
} from '../claude/hooks/lib/threads'
import { counted } from '../claude/hooks/lib/text'
import { boardIdFor } from '../../scripts/ids.mjs'
import { boardsFolder, signedPath } from './keys'
import { PANEL, makePerson } from './person'
import type { Person } from './person'
import type { Panel, Terminal } from './types'

const REFRESH_MS = 1_500
const SHOUTS = 3
const EMPTY = 'No threads yet. Ask OpenCode to start a forum team.'
const HOW = 'reply <thread> <message>, new <title> | <message>, shout <message>, page'

type Thread = ReturnType<typeof build>[number]
type Message = ReturnType<typeof messagesOf>[number]

const sizeOf = (path: string) => (existsSync(path) ? statSync(path).size : 0)

const nameOf = ({ from, key, line }: Message, yours: Map<string, number | undefined>) => {
  if (from !== 'User') return from
  return key && line && yours.get(key) === line ? 'You' : 'User (not verified)'
}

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

function Post(props: { post: Message; yours: Map<string, number | undefined> }) {
  return (
    <box flexDirection="column" marginBottom={1}>
      <text>
        <b>{nameOf(props.post, props.yours)}</b> {timeOf(props.post)}
      </text>
      <text>{props.post.text}</text>
      <For each={extrasOf(props.post)}>{line => <text>{line}</text>}</For>
      <Show when={reactionsOf(props.post)}>
        <text>{reactionsOf(props.post)}</text>
      </Show>
    </box>
  )
}

function Forum(props: { panel: Panel; context: Terminal; person: Person }) {
  const board = () => {
    const session = props.panel.sessionID
    return boardIdFor('opencode', props.context.data.session.root(session) ?? session)
  }
  const [threads, setThreads] = createSignal<Thread[]>([])
  const [shouts, setShouts] = createSignal<Message[]>([])
  const [yours, setYours] = createSignal(new Map<string, number | undefined>())
  const [isTaken, setTaken] = createSignal(true)
  const [cursor, setCursor] = createSignal(0)
  const [openId, setOpenId] = createSignal(0)
  const opened = () => threads().find(one => one.id === openId())
  let seen = ''

  const refresh = () => {
    setTaken(props.person.isTaken())
    const id = board()
    const path = join(boardsFolder(), `${id}.jsonl`)
    const next = `${sizeOf(path)} ${sizeOf(signedPath(id))} ${props.person.isTaken()}`
    if (next === seen) return
    seen = next
    const events = sizeOf(path)
      ? readFileSync(path, 'utf8').split('\n').filter(Boolean).flatMap(parse)
      : []
    const first = keyLines(events)
    setYours(new Map([...props.person.isYours(id)].map(key => [key, first.get(key)])))
    setThreads(build(events).sort(newestFirst))
    setShouts(shoutsOf(events).slice(-SHOUTS))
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
            <Show when={!isTaken()}>
              <text flexShrink={0}>
                This terminal can't post as you yet. In a terminal that can, type /bulletin allow{' '}
                {props.person.code}. If there is none, run "opencode service restart" when no agents
                are working, then open this terminal again.
              </text>
            </Show>
            <For each={shouts()}>
              {shout => (
                <text flexShrink={0}>
                  {nameOf(shout, yours())} to everyone: {shout.text}
                </text>
              )}
            </For>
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
            <text>/bulletin {HOW}</text>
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
              <For each={messagesOf(thread())}>{post => <Post post={post} yours={yours()} />}</For>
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
    const person = makePerson(context)

    context.ui.slot({
      append: 'session.panel',
      render: panel => (
        <Show when={panel.name === PANEL}>
          <Forum panel={panel} context={context} person={person} />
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
                  .catch(() => context.ui.toast.show({ message: "Couldn't do that. Try again." }))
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
