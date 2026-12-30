import { execFile } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import type { EngineInterface } from 'claude-code'

import { live } from '../claude/hooks/live'
import { PORT } from './port.mjs'
import type { Server } from './types'

export type Agent = { id: string; type: string; cwd: string; status: 'running' | 'completed' }

export type Forum = {
  board: string
  live: typeof live
  state: Map<string, unknown>
  agents: Map<string, Agent>
  drawn: number
  beat: { at: number; names: string }
}

type Ran = { exitCode: number; stdout: string; stderr: string }

const ROOT = join(import.meta.dirname, '../..')
const BLANK = structuredClone(live)

export const boardsFolder = () => join(homedir(), '.claude', 'bulletins')

export const forumFor = (board: string): Forum => ({
  board,
  live: { ...structuredClone(BLANK), board, app: PORT.name },
  state: new Map(),
  agents: new Map(),
  drawn: -1,
  beat: { at: 0, names: '' },
})

let queue: Promise<unknown> = Promise.resolve()

export function turn<Value>(forum: Forum, work: () => Promise<Value>): Promise<Value> {
  const next = queue.then(async () => {
    Object.assign(live, forum.live)
    try {
      return await work()
    } finally {
      forum.live = { ...live }
    }
  })
  queue = next.catch(() => undefined)
  return next
}

export function writeFile(path: string, text: string) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  writeFileSync(path, text, { mode: 0o600 })
}

function run([first = '', ...rest]: string[], stdin = '', board = ''): Promise<Ran> {
  const isScript = first === 'node'
  const env = {
    ...process.env,
    CLAUDE_CODE_SESSION_ID: '',
    OPENCODE_SESSION_ID: board,
    ...(isScript && { BUN_BE_BUN: '1' }),
  }
  return new Promise(done => {
    const child = execFile(
      isScript ? process.execPath : first,
      rest,
      { env, maxBuffer: 32_000_000 },
      (error, stdout, stderr) => done({ exitCode: error ? 1 : 0, stdout, stderr }),
    )
    child.stdin?.end(stdin)
  })
}

export const runScript = (name: string) => run(['node', join(ROOT, 'scripts', `${name}.mjs`)])

export function engineFor(server: Server, forum: Forum): EngineInterface {
  const engine = {
    state: forum.state,
    plugin: { root: ROOT },
    env: { get: async (name: string) => (name === 'HOME' ? homedir() : process.env[name]) },
    fs: {
      exists: async (path: string) => existsSync(path),
      read: async (path: string) => readFileSync(path, 'utf8'),
      write: async (path: string, text: string) => writeFile(path, text),
      stat: async (path: string) => statSync(path),
      list: async (path: string) => readdirSync(path).map(name => ({ name })),
      remove: async (path: string) => rmSync(path, { force: true }),
    },
    process: {
      run: (command: string[], options?: { stdin?: string }) =>
        run(command, options?.stdin, forum.board),
    },
    session: {
      id: async () => forum.board,
      send: async ({ to, text }: { to: { agentId: string }; text: string }) => {
        await server.session.synthetic({ sessionID: to.agentId, text })
        return { isDelivered: true }
      },
    },
    agent: {
      list: async () => [...forum.agents.values()].map(agent => ({ ...agent, tokenCount: 0 })),
      spawn: async () => ({ deny: 'OpenCode wakes the session it has.' }),
    },
    ui: { toast: () => undefined, open: async () => undefined },
  }
  return engine as unknown as EngineInterface
}
