import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { refresh } from '../claude/hooks/board/board'
import { keepOut, nudgeFor, skillNudgeFor } from '../claude/hooks/board/memory'
import { noteFor } from '../claude/hooks/board/notes'
import { drawFaces } from '../claude/hooks/board/people'
import { wakeSleepers } from '../claude/hooks/board/waking'
import { live } from '../claude/hooks/live'
import { readUsers, updateTyped } from '../claude/hooks/state'
import { boardIdFor } from '../../scripts/ids.mjs'
import { engineFor, forumFor, runScript, turn, writeFile } from './engine'
import type { Forum, Host } from './engine'
import { ask, boardsFolder, doorOf, register, trustedKeys, vouch } from './keys'
import { PORT } from './port.mjs'
import { FORUM } from './rpc'
import type { Server, ToolDone } from './types'

const POLL_MS = 1_500
const BEAT_MS = 15_000
const LONGEST_MS = 600_000
const RUNS_SCRIPT = /bulletin\.mjs/
const LONG_RUNS =
  /(?:bulletin\.mjs["']?|\$\{?\w+\}?["']?|(?<![\w-])([\w-]+)\s*\(\)\s*\{[\s\S]*\s\1)\s+(?:wait\b|lock\b[^\n]*--wait\b)/
const PATHS = ['command', 'path', 'filePath', 'file_path']

type Place = { forum: Forum; agentId?: string }

const textIn = (input: Record<string, unknown>) =>
  PATHS.map(key => input[key])
    .filter(one => typeof one === 'string')
    .join('\n')

const hasBoard = ({ board }: Forum) => existsSync(join(boardsFolder(), `${board}.jsonl`))

export default {
  id: 'dystopian-team',
  async setup(server: Server) {
    const forums = new Map<string, Forum>()
    const places = new Map<string, Promise<Place>>()
    const inner = new Map<string, string[]>()

    void runScript('update').catch(() => undefined)

    const door = doorOf()
    const host: Host = {
      send: (sessionID, text) => server.session.synthetic({ sessionID, text }),
      prompt: async () => undefined,
      toast: () => undefined,
      open: () => undefined,
      ran: () => undefined,
    }

    const trust = (forum: Forum) =>
      updateTyped(engineFor(host, forum), () => trustedKeys(forum.board, door.keys))

    const forumOf = (root: string) => {
      const forum = forums.get(root) ?? forumFor(boardIdFor('opencode', root))
      forums.set(root, forum)
      door.forums.set(forum.board, async () => ({
        users: await readUsers(engineFor(host, forum)),
        agents: [...forum.agents.values()],
      }))
      return forum
    }

    const find = async (sessionID: string): Promise<Place> => {
      const session = await server.session.get({ sessionID })
      let root = session
      while (root.parentID) root = await server.session.get({ sessionID: root.parentID })
      const forum = forumOf(root.id)
      if (root.id === sessionID) return { forum }
      forum.agents.set(sessionID, {
        id: sessionID,
        type: session.agent ?? 'general',
        cwd: session.location.directory,
        status: 'running',
      })
      return { forum, agentId: sessionID }
    }

    const link = ({ forum, agentId }: Place) => {
      if (!agentId || !hasBoard(forum)) return
      const path = join(boardsFolder(), 'sessions', boardIdFor('opencode', agentId))
      if (!existsSync(path)) writeFile(path, forum.board)
    }

    const placeOf = async (sessionID: string) => {
      const known = places.get(sessionID) ?? find(sessionID)
      places.set(sessionID, known)
      known.catch(() => places.delete(sessionID))
      const place = await known
      link(place)
      return place
    }

    const notesFor = async (forum: Forum, agentId: string | undefined, command: string) => {
      const $ = engineFor(host, forum)
      await trust(forum)
      const loop = agentId ?? 'main'
      const note = await noteFor($, agentId, command)
      const name = (await readUsers($))[loop]
      const nudge = name ? await nudgeFor($, loop, name) : null
      const skillNudge = await skillNudgeFor($, loop, command)
      return [note, nudge, skillNudge].flatMap(one => one ?? [])
    }

    const addNotes = async (event: ToolDone) => {
      const command = typeof event.input.command === 'string' ? event.input.command : ''
      if (event.codemode) {
        inner.set(event.messageID, [...(inner.get(event.messageID) ?? []), command])
        return
      }
      const commands = [command, ...(inner.get(event.messageID) ?? [])].filter(Boolean).join('\n')
      inner.delete(event.messageID)
      const content = event.result?.content
      if (event.status !== 'completed' || !content) return
      const { forum, agentId } = await placeOf(event.sessionID)
      const added = await turn(forum, () => notesFor(forum, agentId, commands))
      if (!added.length) return
      const notes = added.map(text => ({ type: 'text' as const, text }))
      event.result = { ...event.result, content: [...content, ...notes] }
    }

    const beat = async (forum: Forum) => {
      const users = await readUsers(engineFor(host, forum))
      if (!Object.keys(users).length) return
      const running = [...forum.agents.values()].filter(({ status }) => status === 'running')
      const here = [PORT.name, users.main, ...running.map(({ id }) => users[id])]
      const names = [...new Set(here.filter(one => one !== undefined))].sort()
      const joined = names.join('\n')
      if (joined === forum.beat.names && Date.now() - forum.beat.at < BEAT_MS) return
      forum.beat = { at: Date.now(), names: joined }
      const path = join(boardsFolder(), 'presence', forum.board, `${forum.board}.json`)
      writeFile(path, JSON.stringify({ at: forum.beat.at, names }))
    }

    const look = async (forum: Forum) => {
      const $ = engineFor(host, forum)
      await refresh($)
      await trust(forum)
      if (live.size !== forum.drawn) {
        forum.drawn = live.size
        await drawFaces($)
      }
      await beat(forum)
      await wakeSleepers($, await $.agent.list())
    }

    let isLooking = false
    const timer = setInterval(() => {
      if (isLooking) return
      isLooking = true
      const open = [...forums.values()].filter(hasBoard)
      void Promise.allSettled(open.map(forum => turn(forum, () => look(forum)))).finally(() => {
        isLooking = false
      })
    }, POLL_MS)

    await server.shell.hook('create.before', event => {
      event.env.CLAUDE_CODE_SESSION_ID = ''
    })

    await server.rpc.register(FORUM, {
      register: async ({ publicKey = '' }) => ({ isTaken: register(door, publicKey) }),
      ask: async ({ publicKey = '' }) => {
        ask(door, publicKey)
        return {}
      },
      vouch: async ({ code = '', voucher = '', signature = '' }) => ({
        isTaken: vouch(door, code, voucher, signature),
      }),
      people: async ({ board = '' }) => {
        const known = await door.forums.get(board)?.()
        return { users: {}, agents: [], ...known, keys: [...door.keys] }
      },
    })

    await server.session.hook('context', async ({ sessionID }) => {
      door.isShut = true
      await placeOf(sessionID).catch(() => undefined)
    })

    await server.tool.hook('execute.before', async event => {
      door.isShut = true
      const command = typeof event.input.command === 'string' ? event.input.command : ''
      if (RUNS_SCRIPT.test(command) && LONG_RUNS.test(command))
        event.input = { ...event.input, timeout: LONGEST_MS }
      const place = await placeOf(event.sessionID).catch(() => null)
      if (!place?.agentId) return
      const { forum, agentId } = place
      const refused = await turn(forum, () =>
        keepOut(engineFor(host, forum), agentId, textIn(event.input)),
      ).catch(() => null)
      if (refused) throw new Error(refused)
    })

    await server.tool.hook('execute.after', event => addNotes(event).catch(() => undefined))

    const stop = new AbortController()
    void (async () => {
      for await (const { type, data } of server.event.subscribe({ signal: stop.signal })) {
        if (!type.startsWith('session.execution.') || !data?.sessionID) continue
        door.isShut = true
        const known = await places.get(data.sessionID)?.catch(() => null)
        const agent = known?.forum.agents.get(data.sessionID)
        if (agent) agent.status = type.endsWith('.started') ? 'running' : 'completed'
      }
    })().catch(() => undefined)

    return () => {
      clearInterval(timer)
      stop.abort()
    }
  },
}
