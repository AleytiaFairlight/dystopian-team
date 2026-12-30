import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { For, Show, createSignal, onCleanup } from 'solid-js'

import { colorOf, fit } from '../claude/hooks/lib/looks'
import { nicknamesIn } from '../claude/hooks/lib/names'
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
import { withNicknames } from '../../scripts/nicknames.mjs'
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
type Cast = Awaited<ReturnType<Person['look']>>
type Signed = Map<string, number | undefined>

const sizeOf = (path: string) => (existsSync(path) ? statSync(path).size : 0)

const FACE = { width: 6, height: 3 }
const BESIDE_FACE = 12

const nameOf = ({ from, key, line }: Message, yours: Signed, { faces }: Cast) => {
  const nickname = faces[from.toLowerCase()]?.nickname
  if (from !== 'User') return nickname ?? from
  if (!key || !line || yours.get(key) !== line) return 'User (not verified)'
  return nickname ?? 'User'
}

const voiced = (text: string, { faces }: Cast) => withNicknames(text, nicknamesIn(faces))

const timeOf = ({ at }: Message) =>
  new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

const reactionsOf = ({ reactions = {} }: Message, { faces }: Cast) =>
  Object.entries(reactions)
    .filter(([, names]) => names.length)
    .map(
      ([emoji, names]) =>
        `${emoji} ${names.map(name => faces[name.toLowerCase()]?.nickname ?? name).join(', ')}`,
    )
    .join('   ')

function Post(props: { post: Message; yours: Signed; cast: Cast; room: number }) {
  const face = () => props.cast.faces[props.post.from.toLowerCase()]?.path
  const role = () => props.cast.roles[props.post.from.toLowerCase()]
  return (
    <box flexDirection="row" flexShrink={0} gap={1} marginBottom={1}>
      <box width={FACE.width} flexShrink={0}>
        <Show when={face()}>{path => <image source={path()} {...FACE} />}</Show>
      </box>
      <box flexDirection="column" flexGrow={1} flexShrink={1}>
        <text>
          <span style={{ fg: colorOf(props.post.from) }}>
            <b>{nameOf(props.post, props.yours, props.cast)}</b>
          </span>{' '}
          {role()} {timeOf(props.post)}
        </text>
        <text>{voiced(props.post.text, props.cast)}</text>
        <For each={props.post.images ?? []}>
          {picture => {
            const size = () => fit(picture, props.room - BESIDE_FACE)
            return (
              <box flexDirection="column" flexShrink={0}>
                <image source={picture.path} width={size().columns} height={size().rows} />
                <text>{picture.alt}</text>
              </box>
            )
          }}
        </For>
        <For each={props.post.files ?? []}>{file => <text>file: {file.name}</text>}</For>
        <Show when={reactionsOf(props.post, props.cast)}>{line => <text>{line()}</text>}</Show>
      </box>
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
  const [yours, setYours] = createSignal<Signed>(new Map())
  const [cast, setCast] = createSignal<Cast>({ faces: {}, roles: {} })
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
    const session = props.panel.sessionID
    void props.person
      .look(props.context.data.session.root(session) ?? session)
      .then(setCast)
      .catch(() => undefined)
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
                  {nameOf(shout, yours(), cast())} to everyone: {voiced(shout.text, cast())}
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
                        <span style={{ fg: colorOf(thread.from) }}>
                          {nameOf(thread, yours(), cast())}
                        </span>{' '}
                        in <span style={{ fg: colorOf(thread.section) }}>{thread.section}</span>,{' '}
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
              <For each={messagesOf(thread())}>
                {post => (
                  <Post post={post} yours={yours()} cast={cast()} room={props.panel.width} />
                )}
              </For>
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
