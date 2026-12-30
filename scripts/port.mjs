import { closeSync, existsSync, openSync, readSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { PORT as claude } from '../ports/claude/port.mjs'

export const KNOWN = [claude]

const START_BYTES = 128
const PORT_LINE = /^\{"type":"port","port":"([^"]*)"\}$/

export const USER_ONLY = ['shout', 'phone', 'rename', 'order', 'profile', 'permit', 'mind']

const portCalled = id => KNOWN.find(one => one.id === id) ?? claude

export const cacheChoices = KNOWN.flatMap(({ agentCache }) => agentCache)

export const filesOfPorts = KNOWN.map(({ id }) =>
  join(import.meta.dirname, '..', 'ports', id, 'port.mjs'),
)

export const namesOfPorts = () => KNOWN.map(one => one.name.toLowerCase())

export const sessionIn = env => KNOWN.map(one => one.sessionIn(env)).find(Boolean) ?? ''

export const portIn = env => KNOWN.find(one => one.sessionIn(env)) ?? claude

const startOf = path => {
  if (!existsSync(path)) return ''
  const file = openSync(path, 'r')
  try {
    const bytes = Buffer.alloc(START_BYTES)
    return bytes.toString('utf8', 0, readSync(file, bytes))
  } finally {
    closeSync(file)
  }
}

export const portOfBoard = (path, env) => {
  const [first] = startOf(path).split('\n', 1)
  return first ? portCalled(PORT_LINE.exec(first)?.[1]) : portIn(env)
}

export const openingFor = (port, path) =>
  port === claude || statSync(path, { throwIfNoEntry: false })?.size
    ? ''
    : `${JSON.stringify({ type: 'port', port: port.id })}\n`
