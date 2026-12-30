import { existsSync, rmSync } from 'node:fs'

import { refresh } from '../../core/board/board'
import { drawFaces } from '../../core/board/people'
import { runCommand, sendOutbox } from '../../core/command'
import { pollForPerson } from '../../core/events'
import { PERSON } from '../../core/lib/names'
import { readFaces, readRoles, readWebKey, updateUsers } from '../../core/state'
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

export function makePerson(context: Terminal) {
  const { publicKey, sign } = makeKey()
  const forums = new Map<string, { forum: Forum; root: string }>()
  const boards = new Map<string, string>()
  startWith((sessionID, text) => context.client.session.synthetic({ sessionID, text }))
  let isTaken = false
  let trusted: string[] = []
  let isChecking = false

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
    ran: ([, ...script]) => {
      const command = ['node', ...script]
      if (!hasWords(command) || valueAfter(command, '--from') !== PERSON) return
      const key = valueAfter(command, '--key')!
      if (!signLine(forum.board, key, sign, line => isWhatWasTyped(command, line))) say(CHANGED)
    },
  })

  const asForum = async <Value>(root: string, work: ($: ReturnType<typeof engineFor>) => Value) => {
    const known = await forumOf(root)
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
    isYours: (board: string) => new Set(trustedKeys(board, [publicKey, ...trusted])),
    stop: () => clearInterval(timer),
    board: async (root: string) => (await forumOf(root)).forum.board,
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
        if (words === 'clear') rmSync(signedPath(await $.session.id()), { force: true })
        if (words && !isTaken) return say(NOT_YOURS)
        if (words) say(answer)
      })
    },
  }
}

export type Person = ReturnType<typeof makePerson>
