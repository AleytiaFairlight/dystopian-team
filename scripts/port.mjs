import { existsSync, readFileSync, statSync } from 'node:fs'

import { PORT as claude } from '../ports/claude/port.mjs'
import { PORT as opencode } from '../ports/opencode/port.mjs'

export const KNOWN = [claude, opencode]

const portCalled = id => KNOWN.find(one => one.id === id) ?? claude

export const namesOfPorts = () => KNOWN.map(one => one.name.toLowerCase())

export const sessionIn = env => KNOWN.map(one => one.sessionIn(env)).find(Boolean) ?? ''

export const portIn = env => KNOWN.find(one => one.sessionIn(env)) ?? claude

export const portOfBoard = (path, env) => {
  const [first] = existsSync(path) ? readFileSync(path, 'utf8').split('\n', 1) : ['']
  if (!first) return portIn(env)
  const { type, port } = JSON.parse(first)
  return type === 'port' ? portCalled(port) : claude
}

export const openingFor = (port, path) =>
  port === claude || statSync(path, { throwIfNoEntry: false })?.size
    ? ''
    : `${JSON.stringify({ type: 'port', port: port.id })}\n`
