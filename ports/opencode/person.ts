import { existsSync, readFileSync, rmSync } from 'node:fs'

import { refresh } from '../../core/board/board'
import { drawFaces, namesHere } from '../../core/board/people'
import { tagKey } from '../../core/board/suggest'
import { runCommand, sendOutbox } from '../../core/command'
import { pollForPerson } from '../../core/events'
import { PERSON } from '../../core/lib/names'
import { keyLines, parse } from '../../core/lib/threads'
import type { PaneInput } from '../../core/pane/view'
import {
  readOnline,
  readShouts,
  readWebKey,
  updateOnline,
  updateShouts,
  updateThreads,
  updateUsers,
} from '../../core/state'
import { settle } from './elements'
import type { Drawn } from './elements'
import { boardOf, boardPath, engineFor, forumFor, startWith, turn } from './engine'
import type { Forum, Host } from './engine'
import { codeOf, makeKey, signLine, signedPath, trustedKeys } from './keys'
import { FORUM } from './rpc'
import { hasWords, isWhatWasTyped } from './typed'
import type { People, Terminal } from './types'

export const PANEL = 'dystopian-team.forum'

const CHECK_MS = 1_500
const NOT_YOURS =
  "This terminal can't post as you yet, so agents will read this as an ordinary post. Open /bulletin to see why."

const CHANGED = "What was written to the forum isn't what you typed, so it isn't marked as yours."

const valueAfter = (command: string[], flag: string) => command[command.indexOf(flag) + 1]

export type Screen = {
  focus: (key: string) => void
  scroll: (key: string) => void
  changed: () => void
}

const NO_PROOF = `${PERSON} (not verified)`
const DOUBTED = '(not verified) '

type Signed = { from: string; key?: string; line?: number }

const nameFor = (post: Signed, proven: Map<string, unknown>) => {
  if (post.from !== PERSON && post.from !== NO_PROOF) return post.from
  const isProven = !!post.key && !!post.line && proven.get(post.key) === post.line
  return isProven ? PERSON : NO_PROOF
}

async function markUnproven($: ReturnType<typeof engineFor>, proven: Map<string, unknown>) {
  const marked = <Post extends Signed>(post: Post) => {
    const from = nameFor(post, proven)
    return from === post.from ? post : { ...post, from }
  }
  const keep = <Item>(next: Item[], now: Item[]) =>
    next.every((one, at) => one === now[at]) ? now : next
  await updateThreads($, threads => {
    const next = threads.map(thread => {
      const replies = keep(thread.replies.map(marked), thread.replies)
      const first = marked(thread)
      return first === thread && replies === thread.replies ? thread : { ...first, replies }
    })
    return keep(next, threads)
  })
  await updateShouts($, shouts => {
    const next = shouts.map(shout => {
      const from = nameFor(shout, proven)
      if (from === shout.from) return shout
      const text = from === NO_PROOF ? `${DOUBTED}${shout.text}` : shout.text.slice(DOUBTED.length)
      return { ...shout, from, text }
    })
    return keep(next, shouts)
  })
}

type Engine = ReturnType<typeof engineFor>

export type View = ($: Engine, input: PaneInput) => unknown

export function makePerson(context: Terminal, view: View) {
  const { publicKey, sign } = makeKey()
  const forums = new Map<string, { forum: Forum; root: string }>()
  const boards = new Map<string, string>()
  startWith((sessionID, text) => context.client.session.synthetic({ sessionID, text }))
  let isTaken = false
  let trusted: string[] = []
  let isChecking = false
  let screen: Screen | undefined

  const server = () => context.client.rpc(FORUM)
  const say = (message: string) => context.ui.toast.show({ message })

  const get = (sessionID: string) => context.client.session.get({ sessionID })

  const forumOf = async (root: string) => {
    const board = boards.get(root) ?? (await boardOf(get, await get(root)))
    if (existsSync(boardPath(board))) boards.set(root, board)
    const known = forums.get(board) ?? { forum: forumFor(board), root }
    known.root = root
    forums.set(board, known)
    return known
  }

  const hostFor = ({ forum, root }: { forum: Forum; root: string }): Host => ({
    send: (sessionID, text) => context.client.session.synthetic({ sessionID, text }),
    prompt: text => context.client.session.prompt({ sessionID: root, text }),
    toast: say,
    open: () => void context.ui.panel.open(PANEL),
    focus: key => screen?.focus(key),
    scroll: key => screen?.scroll(key),
    changed: () => screen?.changed(),
    ran: ([, ...script]) => {
      const command = ['node', ...script]
      if (!hasWords(command) || valueAfter(command, '--from') !== PERSON) return
      const key = valueAfter(command, '--key')!
      if (!signLine(forum.board, key, sign, line => isWhatWasTyped(command, line))) say(CHANGED)
      else if (!isTaken) say(NOT_YOURS)
    },
  })

  const inForum = async <Value>(
    root: string,
    work: ($: ReturnType<typeof engineFor>, forum: Forum) => Value,
  ) => {
    const known = await forumOf(root)
    return turn(known.forum, async () => work(engineFor(hostFor(known), known.forum), known.forum))
  }

  const asForum = async <Value>(root: string, work: ($: ReturnType<typeof engineFor>) => Value) => {
    const { forum } = await forumOf(root)
    const people: People = await server().people({ board: forum.board })
    return inForum(root, async $ => {
      forum.agents = new Map(people.agents.map(agent => [agent.id, agent]))
      await updateUsers($, () => people.users)
      await refresh($)
      return work($)
    })
  }

  const proven = (board: string) => {
    const events = existsSync(boardPath(board))
      ? readFileSync(boardPath(board), 'utf8').split('\n').filter(Boolean).flatMap(parse)
      : []
    const first = keyLines(events)
    return new Map(trustedKeys(board, [publicKey, ...trusted]).map(key => [key, first.get(key)]))
  }

  const check = async () => {
    isTaken = (await server().register({ publicKey })).isTaken
    if (!isTaken) await server().ask({ publicKey })
    trusted = (await server().people({ board: '' })).keys
    for (const { root } of forums.values()) {
      await asForum(root, async $ => {
        if (await readWebKey($)) await pollForPerson($)
      })
    }
  }

  const timer = setInterval(() => {
    if (isChecking) return
    isChecking = true
    void check()
      .catch(() => undefined)
      .finally(() => {
        isChecking = false
      })
  }, CHECK_MS)
  void check().catch(() => undefined)

  const allow = async (code: string) => {
    const signature = sign(`vouch\n${code}`)
    const answer = await server().vouch({ code, voucher: publicKey, signature })
    say(
      answer.isTaken
        ? 'That terminal can post as you now.'
        : `No terminal is asking with the code ${code}, or this one can't post as you itself.`,
    )
  }

  return {
    code: codeOf(publicKey),
    isTaken: () => isTaken,
    stop: () => clearInterval(timer),
    board: async (root: string) => (await forumOf(root)).forum.board,
    show: (next: Screen | undefined) => {
      screen = next
    },
    sync: (root: string) =>
      asForum(root, async $ => {
        await drawFaces($)
        const { forum } = await forumOf(root)
        const here = await namesHere($, [...forum.agents.values()])
        const online = await readOnline($)
        if (here.join() !== online.join()) await updateOnline($, () => here)
      }),
    draw: (root: string, width: number): Promise<Drawn[]> =>
      inForum(root, async ($, forum) => {
        await refresh($)
        await markUnproven($, proven(forum.board))
        const input = { props: { bodyColumns: width } } as PaneInput
        return settle(await view($, input))
      }),
    act: (root: string, work: ($: Engine) => unknown) =>
      inForum(root, async $ => {
        await work($)
        await sendOutbox($)
      }),
    tag: (root: string, key: string) => inForum(root, $ => tagKey($, key)),
    async command(root: string, input: string) {
      const words = input.trim()
      const [, code] = /^allow\s+(\S+)$/.exec(words) ?? []
      if (code) return allow(code.toLowerCase())
      await asForum(root, async $ => {
        const answer = await runCommand($, words)
        await sendOutbox($)
        if (words === 'clear') rmSync(signedPath(await $.session.id()), { force: true })
        if (words && !isTaken) return say(NOT_YOURS)
        if (words) say(answer)
      })
    },
  }
}

export type Person = ReturnType<typeof makePerson>
