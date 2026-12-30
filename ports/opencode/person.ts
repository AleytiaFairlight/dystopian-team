import { rmSync } from 'node:fs'

import { refresh } from '../claude/hooks/board/board'
import { drawFaces } from '../claude/hooks/board/people'
import { readWeb } from '../claude/hooks/board/web'
import { runCommand, sendOutbox } from '../claude/hooks/command'
import { PERSON } from '../claude/hooks/lib/names'
import { readFaces, readRoles, readWebKey, updateUsers } from '../claude/hooks/state'
import { boardIdFor } from '../../scripts/ids.mjs'
import { engineFor, forumFor, turn } from './engine'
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

export function makePerson(context: Terminal) {
  const { publicKey, sign } = makeKey()
  const forums = new Map<string, { forum: Forum; root: string }>()
  let isTaken = false
  let trusted: string[] = []
  let isChecking = false

  const server = () => context.client.rpc(FORUM)
  const say = (message: string) => context.ui.toast.show({ message })

  const forumOf = (root: string) => {
    const board = boardIdFor('opencode', root)
    const known = forums.get(board) ?? { forum: forumFor(board), root }
    forums.set(board, known)
    return known
  }

  const hostFor = ({ forum, root }: { forum: Forum; root: string }): Host => ({
    send: (sessionID, text) => context.client.session.synthetic({ sessionID, text }),
    prompt: text => context.client.session.prompt({ sessionID: root, text }),
    toast: say,
    open: () => void context.ui.panel.open(PANEL),
    ran: ([, ...script]) => {
      const command = ['node', ...script]
      if (!hasWords(command) || valueAfter(command, '--from') !== PERSON) return
      const key = valueAfter(command, '--key')!
      if (!signLine(forum.board, key, sign, line => isWhatWasTyped(command, line))) say(CHANGED)
    },
  })

  const asForum = <Value>(root: string, work: ($: ReturnType<typeof engineFor>) => Value) => {
    const known = forumOf(root)
    const { forum } = known
    return turn(forum, async () => {
      const $ = engineFor(hostFor(known), forum)
      const people: People = await server().people({ board: forum.board })
      forum.agents = new Map(people.agents.map(agent => [agent.id, agent]))
      await updateUsers($, () => people.users)
      await refresh($)
      return work($)
    })
  }

  const check = async () => {
    isTaken = (await server().register({ publicKey })).isTaken
    if (!isTaken) await server().ask({ publicKey })
    trusted = (await server().people({ board: '' })).keys
    for (const { forum, root } of forums.values()) {
      await asForum(root, async $ => {
        if (await readWebKey($)) await readWeb($)
      })
      forum.drawn = forum.live.size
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
    isYours: (board: string) => new Set(trustedKeys(board, [publicKey, ...trusted])),
    stop: () => clearInterval(timer),
    look: (root: string) =>
      asForum(root, async $ => {
        await drawFaces($)
        return { faces: await readFaces($), roles: await readRoles($) }
      }),
    async command(root: string, input: string) {
      const words = input.trim()
      const [, code] = /^allow\s+(\S+)$/.exec(words) ?? []
      if (code) return allow(code.toLowerCase())
      await asForum(root, async $ => {
        const answer = await runCommand($, words)
        await sendOutbox($)
        if (words === 'clear') rmSync(signedPath(forumOf(root).forum.board), { force: true })
        if (words && !isTaken) return say(NOT_YOURS)
        if (words) say(answer)
      })
    },
  }
}

export type Person = ReturnType<typeof makePerson>
