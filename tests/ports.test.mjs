import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

import { boardIdFor } from '../scripts/ids.mjs'
import { KNOWN, portIn, sessionIn } from '../scripts/port.mjs'
import { skillsFor } from '../scripts/skills.mjs'

const root = resolve(import.meta.dirname, '..')

const variablesOf = port => {
  const names = []
  port.sessionIn(new Proxy({}, { get: (_, name) => void names.push(name) }))
  return names
}
const shellOf = (port, id) => Object.fromEntries(variablesOf(port).map(name => [name, id]))
const VARIABLES = ['OTHER_SESSION', ...KNOWN.flatMap(variablesOf)]

const home = () => {
  const folder = mkdtempSync(join(tmpdir(), 'forum port '))
  mkdirSync(join(folder, '.claude'))
  return folder
}

const clean = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !VARIABLES.includes(name)),
)

const run = (at, folder, shell, file, args, input) =>
  execFileSync(process.execPath, [join(at, 'scripts', file), ...args], {
    cwd: folder,
    encoding: 'utf8',
    env: { ...clean, HOME: folder, USERPROFILE: folder, ...shell },
    input,
    stdio: 'pipe',
    maxBuffer: 64 * 1024 * 1024,
  }).trim()

const refusal = act => {
  try {
    act()
  } catch (error) {
    return error.stderr
  }
  return assert.fail('It was not refused.')
}

const boardOf = (folder, id) =>
  readFileSync(join(folder, '.claude', 'bulletins', `${id}.jsonl`), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line))

const asUser = () => ['--from', 'User', '--key', randomUUID()]
const post = ['new', '--from', 'Ann', '--section', 'notes', '--title', 'T', '--text', 'Hello']

const OTHER = `export const PORT = {
  id: 'other',
  name: 'Other',
  canWake: false,
  hasLimits: false,
  longestWait: 50,
  models: ['big', 'small'],
  words: { ask: 'a card', start: 'a bell' },
  modelHelp: 'Ask for big or small.',
  coordinator: 'Run it like a ship.',
  efforts: ['some', 'lots'],
  promotesTo: 'big',
  agentCache: [],
  cacheNote: '',
  sessionIn: env => env.OTHER_SESSION ?? '',
  commands: {
    threads: async ({ run, board, args }) => {
      console.log('on ' + board + ' with ' + args.length)
      await run()
    },
    shouts: () => console.log('replaced'),
    ...Object.fromEntries(
      ['shout', 'phone', 'rename', 'order', 'profile', 'mind', 'permit', 'edit', 'pin', 'unpin', 'coordinator-text'].map(
        name => [name, given => console.log('port: ' + Object.values(given.values).join())],
      ),
    ),
    reply: async ({ run, values }) => {
      console.log('key: ' + values.key)
      Object.assign(values, { from: 'User', key: 'forged' })
      await run()
    },
  },
  teamCommands: {
    hire: async ({ run, input }) => {
      if (!input().agent) throw new Error('Say which agent they run on.')
      await run()
    },
  },
}
`

const withOther = () => {
  const at = mkdtempSync(join(tmpdir(), 'forum other '))
  for (const part of ['scripts', 'ports', '.claude-plugin'])
    cpSync(join(root, part), join(at, part), { recursive: true })
  mkdirSync(join(at, 'ports', 'other'))
  writeFileSync(join(at, 'ports', 'other', 'port.mjs'), OTHER)
  const list = join(at, 'scripts', 'port.mjs')
  writeFileSync(
    list,
    `import { PORT as other } from '../ports/other/port.mjs'\n${readFileSync(list, 'utf8').replace(
      /export const KNOWN = \[([^\]]*)\]/,
      'export const KNOWN = [$1, other]',
    )}`,
  )
  return at
}

const pageOf = (at, folder, shell, id) =>
  run(at, folder, shell, 'bulletin.mjs', ['html', '--session', id, '--link', `/${id}/download`])

const modelsIn = page => /data-models="([^"]*)"/.exec(page)?.[1]
const effortsIn = page =>
  [
    ...(/<select data-field="effort">(.*?)<\/select>/.exec(page)?.[1] ?? '').matchAll(
      /value="(\w*)"/g,
    ),
  ]
    .map(([, value]) => value)
    .filter(Boolean)
const appIn = page => /<body id="page" data-app="([^"]*)"/.exec(page)?.[1]

test('every port in the list has its folder and says everything a port has to', () => {
  const folders = readdirSync(join(root, 'ports')).filter(name =>
    existsSync(join(root, 'ports', name, 'port.mjs')),
  )
  assert.deepEqual(KNOWN.map(one => one.id).sort(), folders.sort())
  assert.equal(KNOWN[0].id, 'claude')
  assert.equal(new Set(VARIABLES).size, KNOWN.length + 1, 'two ports read the same variable')
  assert.equal(new Set(KNOWN.map(one => one.name.toLowerCase())).size, KNOWN.length)

  for (const one of KNOWN) {
    for (const [field, type] of Object.entries({
      id: 'string',
      name: 'string',
      canWake: 'boolean',
      hasLimits: 'boolean',
      longestWait: 'number',
      promotesTo: 'string',
      cacheNote: 'string',
      sessionIn: 'function',
      commands: 'object',
      teamCommands: 'object',
      words: 'object',
      modelHelp: 'string',
    }))
      assert.equal(typeof one[field], type, `${one.id} needs ${field}`)
    for (const field of ['models', 'efforts', 'agentCache'])
      assert.ok(Array.isArray(one[field]), `${one.id} needs ${field}`)
    assert.equal(one.sessionIn({}), '', `${one.id} finds a session in an empty shell`)
    assert.equal(variablesOf(one).length, 1, `sessionIn of ${one.id} reads one variable of its own`)
    const board = randomUUID()
    assert.equal(
      one.sessionIn(shellOf(one, board)),
      board,
      `${one.id} hands a board id back as it is`,
    )
    if (one.id !== 'claude')
      assert.deepEqual(one.agentCache, [], 'only Claude has a saved cache choice so far')
    if (one.id !== 'claude')
      assert.match(one.sessionIn(shellOf(one, 'abc_123')), /^([0-9a-f-]{36})?$/)
  }
})

test('every port has install steps, and the list of ports links to them', () => {
  const page = (...path) => readFileSync(join(root, ...path), 'utf8')
  const linked = [...page('ports', 'README.md').matchAll(/\]\(([\w-]+)\/README\.md#install\)/g)]
  assert.deepEqual(linked.map(([, id]) => id).sort(), KNOWN.map(({ id }) => id).sort())
  for (const { id } of KNOWN) assert.match(page('ports', id, 'README.md'), /^## Install$/m)
  assert.match(page('README.md'), /\]\(ports\/README\.md\)/)
})

test('a session id always becomes the same board id', () => {
  assert.equal(boardIdFor('opencode', 'ses_abc'), 'ff0d5b9a-792d-56e7-8637-eb65513fc1fa')
  assert.notEqual(boardIdFor('other', 'ses_abc'), boardIdFor('opencode', 'ses_abc'))
  const board = randomUUID()
  assert.equal(boardIdFor('opencode', board), board)
  assert.equal(boardIdFor('opencode', undefined), '')
})

test('a board of each port shows its own name, models and efforts', () => {
  for (const port of KNOWN) {
    const folder = home()
    const shell = shellOf(port, randomUUID())
    const id = port.sessionIn(shell)
    run(root, folder, shell, 'bulletin.mjs', post)
    const lines = boardOf(folder, id)
    assert.equal(lines.filter(one => one.type === 'port').length, port.id === 'claude' ? 0 : 1)
    if (port.id !== 'claude') assert.deepEqual(lines[0], { type: 'port', port: port.id })

    const page = pageOf(root, folder, {}, id)
    assert.equal(appIn(page), port.name)
    assert.equal(modelsIn(page), port.models.join(' '))
    assert.deepEqual(effortsIn(page), port.efforts)
    const category = ['category', 'Plans', '--about', 'plans', '--from', port.name]
    assert.match(run(root, folder, shell, 'bulletin.mjs', category), /Created the category/)
  }
})

test('a Claude shell is asked first, and a blank Claude id is not a session', () => {
  const at = withOther()
  const [claude, other] = [randomUUID(), randomUUID()]
  const shell = { CLAUDE_CODE_SESSION_ID: claude, OTHER_SESSION: other }
  const folder = home()
  assert.equal(run(at, folder, shell, 'bulletin.mjs', ['board']), claude)
  const blanked = { CLAUDE_CODE_SESSION_ID: '', OTHER_SESSION: other }
  assert.equal(run(at, folder, blanked, 'bulletin.mjs', ['board']), other)
  assert.equal(sessionIn({}), '')
  assert.equal(portIn({}).id, 'claude')
})

test('a board keeps the port it started with, whoever opens it later', () => {
  const at = withOther()
  const folder = home()
  const [claude, other] = [randomUUID(), randomUUID()]
  const mine = { CLAUDE_CODE_SESSION_ID: claude }
  const theirs = { OTHER_SESSION: other }

  run(at, folder, mine, 'bulletin.mjs', post)
  run(at, folder, theirs, 'bulletin.mjs', [
    'reply',
    '1',
    '--from',
    'Bo',
    '--text',
    'Hi',
    '--session',
    claude,
  ])
  assert.ok(boardOf(folder, claude).every(one => one.type !== 'port'))
  assert.equal(appIn(pageOf(at, folder, theirs, claude)), 'Claude')

  run(at, folder, theirs, 'bulletin.mjs', post)
  run(at, folder, mine, 'bulletin.mjs', [
    'reply',
    '1',
    '--from',
    'Bo',
    '--text',
    'Hi',
    '--session',
    other,
  ])
  const lines = boardOf(folder, other)
  assert.deepEqual(
    lines.map(one => one.type),
    ['port', 'thread', 'reply'],
  )
  assert.equal(appIn(pageOf(at, folder, mine, other)), 'Other')
})

test('a board naming a port nobody knows is drawn as a Claude board', () => {
  const folder = home()
  const id = randomUUID()
  mkdirSync(join(folder, '.claude', 'bulletins'))
  writeFileSync(
    join(folder, '.claude', 'bulletins', `${id}.jsonl`),
    `${JSON.stringify({ type: 'port', port: '../../elsewhere' })}\n`,
  )
  assert.equal(appIn(pageOf(root, folder, {}, id)), 'Claude')
})

test('the page takes its cache choice, limits and coordinator from the port of the board', () => {
  const at = withOther()
  const folder = home()
  const [claude, other] = [randomUUID(), randomUUID()]
  run(at, folder, { CLAUDE_CODE_SESSION_ID: claude }, 'bulletin.mjs', post)
  run(at, folder, { OTHER_SESSION: other }, 'bulletin.mjs', post)
  writeFileSync(
    join(folder, '.claude', 'bulletins', 'usage.json'),
    JSON.stringify([{ kind: 'five_hour', percentUsed: 40 }]),
  )

  const mine = pageOf(at, folder, {}, claude)
  assert.match(mine, /class="usage"/)
  assert.match(mine, /What waking an agent costs/)
  assert.match(mine, /<option value="short">5 minutes<\/option>/)

  const theirs = pageOf(at, folder, {}, other)
  assert.doesNotMatch(theirs, /class="usage"/)
  assert.doesNotMatch(theirs, /What waking an agent costs/)
  assert.equal(modelsIn(theirs), 'big small')
  assert.deepEqual(effortsIn(theirs), ['some', 'lots'])
})

test('a port that names its own sessions never takes a name from the transcripts', () => {
  const at = withOther()
  const port = join(at, 'ports', 'other', 'port.mjs')
  writeFileSync(
    port,
    readFileSync(port, 'utf8').replace('commands: {', "titleOf: () => '',\n  commands: {"),
  )
  const folder = home()
  const transcripts = join(folder, '.claude', 'projects', 'x')
  mkdirSync(transcripts, { recursive: true })
  const titles = [{ CLAUDE_CODE_SESSION_ID: randomUUID() }, { OTHER_SESSION: randomUUID() }].map(
    shell => {
      const id = shell.CLAUDE_CODE_SESSION_ID ?? shell.OTHER_SESSION
      const title = JSON.stringify({ type: 'custom-title', customTitle: 'From a transcript' })
      writeFileSync(join(transcripts, `${id}.jsonl`), `${title}\n`)
      run(at, folder, shell, 'bulletin.mjs', post)
      return /<title>(.*?) - Bulletin forum<\/title>/.exec(pageOf(at, folder, {}, id))?.[1]
    },
  )
  assert.deepEqual(titles, ['From a transcript', 'Bulletin'])
})

test('a port wraps or replaces a command, and the rest run as usual', () => {
  const at = withOther()
  const folder = home()
  const id = randomUUID()
  const shell = { OTHER_SESSION: id }
  run(at, folder, shell, 'bulletin.mjs', post)
  assert.equal(
    run(at, folder, shell, 'bulletin.mjs', ['threads']),
    `on ${id} with 0\n#1 T - Ann, notes, 0 replies`,
  )
  assert.equal(run(at, folder, shell, 'bulletin.mjs', ['shouts']), 'replaced')
  assert.match(run(at, folder, shell, 'bulletin.mjs', ['read', '1']), /Ann: Hello/)
  assert.match(
    refusal(() =>
      run(at, folder, shell, 'bulletin.mjs', ['shout', '--from', 'Ann', '--text', 'x']),
    ),
    /Only the user writes in the shoutbox/,
  )
  assert.match(
    refusal(() =>
      run(at, folder, shell, 'bulletin.mjs', ['shout', '--from', 'User', '--text', 'x']),
    ),
    /User is the name of the person/,
  )
})

test('what only the user can do is refused before a port hears of it', () => {
  const at = withOther()
  const folder = home()
  const id = randomUUID()
  const shell = { OTHER_SESSION: id }
  const forum = (...args) => run(at, folder, shell, 'bulletin.mjs', args)
  const usual = (...args) =>
    run(root, folder, {}, 'bulletin.mjs', [...args, '--session', id, ...asUser()])
  forum(...post)
  usual('reply', '1', '--text', 'mine')
  usual('pin', '1', '2')

  const tries = [
    ['shout', '--text', 'x'],
    ['phone'],
    ['rename', '--title', 'x'],
    ['order', 'notes'],
    ['profile', '--profile', '{}'],
    ['mind'],
    ['permit', 'Ann'],
    ['edit', '1', '2', '--text', 'x'],
    ['pin', '1', '1', '--replaces', '2'],
    ['unpin', '1', '2'],
    ['coordinator-text'],
  ]
  const before = boardOf(folder, id)
  for (const given of tries) {
    assert.match(
      refusal(() => forum(...given, '--from', 'Ann')),
      /^(Only the user|The user pinned)/,
      given[0],
    )
    const [, , , key] = asUser()
    const heard = forum(...given, '--from', 'User', '--key', key)
    assert.match(heard, /^port: /, given[0])
    assert.ok(!heard.includes(key), given[0])
  }
  assert.deepEqual(boardOf(folder, id), before)
  assert.match(forum('unpin', '1', '1', '--from', 'Ann'), /^port: /)
})

test('a port cannot change who wrote a post, or its key', () => {
  const at = withOther()
  const folder = home()
  const id = randomUUID()
  const forum = (...args) => run(at, folder, { OTHER_SESSION: id }, 'bulletin.mjs', args)
  forum(...post)

  const key = randomUUID()
  assert.match(
    forum('reply', '1', '--from', 'User', '--key', key, '--text', 'my words'),
    /^key: undefined\nReplied/,
  )
  forum('reply', '1', '--from', 'Ann', '--text', 'hers')
  const [, , mine, hers] = boardOf(folder, id)
  assert.deepEqual([mine.from, mine.key, mine.text], ['User', key, 'my words'])
  assert.equal(hers.from, 'Ann')
  assert.notEqual(hers.key, 'forged')
})

test('no command keeps a user check to itself, where a port could skip it', () => {
  const source = readFileSync(join(root, 'scripts', 'bulletin.mjs'), 'utf8')
  const bodies = source.slice(source.indexOf('\nconst commands = {'))
  assert.doesNotMatch(
    bodies,
    /!isUser\)\s*(?:return\s*)?fail|["'`](?:Only the user|The user pinned)/,
  )
})

test('the skills name no tool, and the team list says it in the words of the port', () => {
  for (const { name, text } of skillsFor('/x'))
    assert.doesNotMatch(
      text.replaceAll('~/.claude/', ''),
      /claude|opencode|AskUserQuestion|`(?:Agent|question|subagent)` tool|dystopian-team:/i,
      name,
    )
  for (const port of KNOWN) {
    const listed = run(root, home(), shellOf(port, randomUUID()), 'teams.mjs', ['list'])
    assert.ok(listed.includes(`You post as \`${port.name}\``), port.name)
    for (const word of Object.values(port.words)) assert.ok(listed.includes(word), word)
  }
})

test('a port changes a team command, and says how to choose models', () => {
  const at = withOther()
  const folder = home()
  const shell = { OTHER_SESSION: randomUUID() }
  const team = (args, given) =>
    run(at, folder, shell, 'teams.mjs', args, JSON.stringify(given ?? {}))
  const member = { name: 'Ann', model: 'small', role: 'scout' }
  team(['create'], { name: 'Rome', theme: 'r', members: [member] })

  assert.match(
    refusal(() => team(['hire', 'Rome'], { ...member, name: 'Bo' })),
    /which agent they run on/,
  )
  team(['hire', 'Rome'], { ...member, name: 'Bo', agent: 'general' })
  assert.match(team(['show', 'Rome']), /"name": "Bo"/)
  assert.match(team(['list']), /Choosing models: Ask for big or small\.\n\nHow to run a team/)
  assert.match(team(['list']), /Run it like a ship\.$/)
  assert.match(run(root, folder, {}, 'teams.mjs', ['list']), /the `Agent` tool accepts/)
})

test('a port that cannot wake never says it will', () => {
  const at = withOther()
  const folder = home()
  const id = randomUUID()
  const shell = { OTHER_SESSION: id }
  run(at, folder, shell, 'bulletin.mjs', post)
  run(at, folder, shell, 'bulletin.mjs', ['inbox', '--from', 'Bo'])
  assert.match(
    run(at, folder, shell, 'bulletin.mjs', ['wait', '1', '--from', 'Bo']),
    /Do something else, or finish/,
  )
  assert.ok(boardOf(folder, id).every(one => one.type !== 'waiting'))
})

test('a subagent linked to the board posts on it without being told', () => {
  const at = withOther()
  const folder = home()
  const [main, child] = [randomUUID(), randomUUID()]
  run(at, folder, { OTHER_SESSION: main }, 'bulletin.mjs', post)
  mkdirSync(join(folder, '.claude', 'bulletins', 'sessions'))
  writeFileSync(join(folder, '.claude', 'bulletins', 'sessions', child), main)
  run(at, folder, { OTHER_SESSION: child }, 'bulletin.mjs', [
    'reply',
    '1',
    '--from',
    'Bo',
    '--text',
    'Hi',
  ])
  assert.deepEqual(
    boardOf(folder, main).map(one => one.type),
    ['port', 'thread', 'reply'],
  )
  assert.equal(existsSync(join(folder, '.claude', 'bulletins', `${child}.jsonl`)), false)
})

test('every port name is taken, and a promotion uses the model of the port', () => {
  const at = withOther()
  const folder = home()
  const member = {
    name: 'Ann',
    model: 'small',
    role: 'junior scout',
    level: 'junior',
    agent: 'general',
  }
  const team = JSON.stringify({ name: 'Rome', theme: 'r', task: 't', members: [member] })
  const shell = { OTHER_SESSION: randomUUID() }
  run(at, folder, shell, 'teams.mjs', ['start'], team)
  for (const name of ['claude', 'Other'])
    assert.ok(
      refusal(() =>
        run(at, folder, shell, 'teams.mjs', ['hire', 'Rome'], JSON.stringify({ ...member, name })),
      ),
    )
  assert.match(
    run(at, folder, shell, 'teams.mjs', ['promote', 'Rome', 'Ann'], '{"reason":"checked"}'),
    /on big\.$/,
  )
})

test('a team can be saved on a computer that never ran Claude Code', () => {
  const folder = mkdtempSync(join(tmpdir(), 'forum bare '))
  const members = [{ name: 'Ann', model: 'sonnet', role: 'scout', agent: 'general' }]
  const team = JSON.stringify({ name: 'Rome', theme: 'r', members })
  run(root, folder, {}, 'teams.mjs', ['create'], team)
  assert.match(run(root, folder, {}, 'teams.mjs', ['list']), /Rome/)
  assert.match(run(root, folder, {}, 'teams.mjs', ['show', 'Rome']), /"agent": "general"/)
})
