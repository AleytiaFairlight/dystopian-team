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
import { register } from 'node:module'
import { dirname } from 'node:path'

const STORE = `
export const atom = (ref, initial) => ({ key: ref.key, initial })
export const read = async ($, one) => ($.state.has(one.key) ? $.state.get(one.key) : one.initial)
export const update = async ($, one, change) => {
  const next = change(await read($, one))
  $.state.set(one.key, next)
  return next
}`

const LOADER = `
export async function resolve(specifier, context, next) {
  if (specifier === 'claude-code')
    return { url: ${JSON.stringify(`data:text/javascript,${encodeURIComponent(STORE)}`)}, shortCircuit: true }
  try {
    return await next(specifier, context)
  } catch (error) {
    if (!specifier.startsWith('.')) throw error
    return next(specifier + '.ts', context)
  }
}`

export const useStandIn = () => register(`data:text/javascript,${encodeURIComponent(LOADER)}`)

export const engineFor = ({ root, home, board, env, agents, sent = [] }) => ({
  state: new Map(),
  plugin: { root },
  env: { get: async name => (name === 'HOME' ? home : env[name]) },
  fs: {
    exists: async path => existsSync(path),
    read: async path => readFileSync(path, 'utf8'),
    stat: async path => statSync(path),
    list: async path => readdirSync(path).map(name => ({ name })),
    remove: async path => rmSync(path, { force: true }),
    write: async (path, text) => {
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
      writeFileSync(path, text, { mode: 0o600 })
    },
  },
  process: {
    run: ([, ...command], { stdin = '' } = {}) =>
      new Promise(done => {
        const child = execFile(process.execPath, command, { env }, (error, stdout, stderr) =>
          done({ exitCode: error ? 1 : 0, stdout, stderr }),
        )
        child.stdin.on('error', () => undefined)
        child.stdin.end(stdin)
      }),
  },
  session: {
    id: async () => board,
    send: async ({ to, text }) => {
      sent.push({ to: to.agentId, text })
      return { isDelivered: true }
    },
  },
  agent: { list: async () => agents, spawn: async () => ({ deny: 'It starts no agents.' }) },
  ui: { toast: () => undefined, open: async () => undefined, focus: async () => undefined },
  prompt: { submit: async () => undefined },
  clock: { sleep: ms => new Promise(done => setTimeout(done, ms)) },
})
