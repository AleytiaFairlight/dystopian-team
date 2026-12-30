import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { test } from 'node:test'

const root = resolve(import.meta.dirname, '..')
const CODE = /\.(?:[cm]?[jt]s|tsx)$/
const SHARED = ['core', 'scripts', 'skills', 'types']
const LIST_OF_PORTS = 'scripts/port.mjs'
const PORT_FILE = /^ports\/[^/]+\/port\.mjs$/
const MENTION = /(?<=['"`/])ports['"]?\s*[,/]\s*['"]?([a-z][\w-]*)/g
const RELATIVE = /['"`](\.\.?\/[^'"`\n]+)['"`]/g

const filesIn = folder =>
  readdirSync(join(root, folder), { withFileTypes: true }).flatMap(entry => {
    const path = `${folder}/${entry.name}`
    if (entry.isDirectory()) return entry.name === 'vendor' ? [] : filesIn(path)
    return CODE.test(entry.name) || entry.name === 'SKILL.md' ? [path] : []
  })

const portOf = path => /^ports\/([^/]+)\//.exec(path)?.[1]

const portsUsed = (file, text) => [
  ...[...text.matchAll(RELATIVE)]
    .map(([, path]) => relative(root, resolve(root, file, '..', path)).replaceAll('\\', '/'))
    .filter(path => !(file === LIST_OF_PORTS && PORT_FILE.test(path)))
    .map(path => portOf(`${path}/`)),
  ...[...text.matchAll(MENTION)].filter(() => file !== LIST_OF_PORTS).map(([, name]) => name),
]

const crossed = (file, text) =>
  [...new Set(portsUsed(file, text))].filter(name => name && name !== portOf(file))

test('shared code uses no port, and a port uses no other port', () => {
  const wrong = [...SHARED, 'ports']
    .flatMap(filesIn)
    .flatMap(file =>
      crossed(file, readFileSync(join(root, file), 'utf8')).map(
        name => `${file} uses ports/${name}`,
      ),
    )
  assert.deepEqual(wrong, [], 'move what both need to core/, scripts/, skills/ or types/')
})

test('the check sees every way to reach into a port', () => {
  const inPort = 'ports/lantern/plugin.ts'
  assert.deepEqual(crossed(inPort, "import { a } from '../claude/hooks/register'"), ['claude'])
  assert.deepEqual(crossed(inPort, "await import('../claude/port.mjs')"), ['claude'])
  assert.deepEqual(crossed(inPort, "join(repo, 'ports/claude/hooks')"), ['claude'])
  assert.deepEqual(crossed(inPort, "join(repo, 'ports', 'claude')"), ['claude'])
  assert.deepEqual(crossed(inPort, "import { a } from '../../core/live'"), [])
  assert.deepEqual(crossed(inPort, "import { b } from './pane/pane'"), [])
  assert.deepEqual(crossed('core/live.ts', "import type { A } from '../ports/claude/types'"), [
    'claude',
  ])
  assert.deepEqual(crossed(LIST_OF_PORTS, "import { PORT } from '../ports/claude/port.mjs'"), [])
  assert.deepEqual(crossed(LIST_OF_PORTS, "import { a } from '../ports/claude/hooks/cache'"), [
    'claude',
  ])
  assert.deepEqual(
    crossed('scripts/teams.mjs', "import { PORT } from '../ports/claude/port.mjs'"),
    ['claude'],
  )
})
