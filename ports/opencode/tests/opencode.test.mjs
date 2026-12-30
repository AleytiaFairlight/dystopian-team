import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { rmSync, writeFileSync } from 'node:fs'
import { register } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { PORT } from '../port.mjs'
import { mapOpenCodeSession } from '../script/opencode-compat.mjs'
import { skillsFor } from '../skills.mjs'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const root = mkdtempSync(join(tmpdir(), 'dystopian-opencode-'))
const home = join(root, 'home')
const config = join(root, 'config')
const plugin = join(config, 'plugins', 'dystopian-team')
const boards = join(home, '.claude', 'bulletins')

const WITH_EXTENSIONS = `export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context)
  } catch (error) {
    if (!specifier.startsWith('.')) throw error
    return next(specifier + '.ts', context)
  }
}`

const env = {
  ...process.env,
  HOME: home,
  USERPROFILE: home,
  CLAUDE_CODE_SESSION_ID: '',
  OPENCODE_SESSION_ID: '',
}

const node = (args, extra = {}) =>
  spawnSync(process.execPath, args, { env: { ...env, ...extra }, encoding: 'utf8' })

const install = dest => node([join(repo, 'ports/opencode/index/install.mjs'), '--dest', dest])

const bulletin = (session, ...args) => {
  const ran = node([join(plugin, 'scripts/bulletin.mjs'), ...args], {
    OPENCODE_SESSION_ID: session,
  })
  assert.equal(ran.status, 0, ran.stderr)
  return ran.stdout
}

before(() => {
  mkdirSync(home, { recursive: true })
  const ran = install(config)
  assert.equal(ran.status, 0, ran.stderr)
})

after(() => rmSync(root, { recursive: true, force: true }))

test('the installer puts the plugin, every port and the skills in place', () => {
  for (const path of ['index.ts', 'tui.tsx', 'scripts/bulletin.mjs', '.bundle-stamp']) {
    assert.ok(existsSync(join(plugin, path)), path)
  }
  for (const name of readdirSync(join(repo, 'ports'), { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)) {
    assert.ok(existsSync(join(plugin, 'ports', name, 'port.mjs')), name)
  }
  for (const { name, text } of skillsFor(plugin)) {
    assert.equal(readFileSync(join(config, 'skills', name, 'SKILL.md'), 'utf8'), text)
  }
})

test('the installer replaces its own files and no others', () => {
  assert.equal(install(config).status, 0)

  const taken = join(root, 'taken')
  mkdirSync(join(taken, 'plugins', 'dystopian-team'), { recursive: true })
  writeFileSync(join(taken, 'plugins', 'dystopian-team', 'mine.ts'), 'mine')
  const ran = install(taken)
  assert.equal(ran.status, 1)
  assert.match(ran.stderr, /Refusing to replace/)
  assert.ok(existsSync(join(taken, 'plugins', 'dystopian-team', 'mine.ts')))
  assert.ok(!existsSync(join(taken, 'skills')))
})

test('the installer takes away what the first OpenCode port installed', () => {
  const old = join(root, 'old')
  mkdirSync(join(old, 'skills', 'dystopian-team-bundled'), { recursive: true })
  mkdirSync(join(old, 'commands'), { recursive: true })
  writeFileSync(
    join(old, 'skills', 'dystopian-team-bundled', '.bundle-stamp'),
    'dystopian-team@0.1.0+opencode\n',
  )
  writeFileSync(join(old, 'commands', 'bulletin.md'), '<!-- dystopian-team-opencode-command -->\n')

  assert.equal(install(old).status, 0)
  assert.ok(!existsSync(join(old, 'skills', 'dystopian-team-bundled')))
  assert.ok(!existsSync(join(old, 'commands', 'bulletin.md')))
})

test('an OpenCode session id becomes the same board id every time', () => {
  const id = PORT.sessionIn({ OPENCODE_SESSION_ID: 'ses_abc' })
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/)
  assert.equal(PORT.sessionIn({ OPENCODE_SESSION_ID: 'ses_abc' }), id)
  assert.equal(PORT.sessionIn({ OPENCODE_SESSION_ID: id }), id)
  assert.equal(PORT.sessionIn({}), '')
})

async function startServer(parents) {
  register(`data:text/javascript,${encodeURIComponent(WITH_EXTENSIONS)}`)
  Object.assign(process.env, env)
  const hooks = {}
  const hook = async (name, run) => void (hooks[name] = run)
  const { default: server } = await import(pathToFileURL(join(plugin, 'index.ts')).href)
  const stop = await server.setup({
    session: {
      get: async ({ sessionID }) => ({
        id: sessionID,
        parentID: parents[sessionID],
        agent: 'general',
        location: { directory: home },
      }),
      synthetic: async () => undefined,
      hook,
    },
    tool: { hook },
    shell: { hook },
    event: { subscribe: async function* () {} },
  })
  return { hooks, stop }
}

test('the server keeps subagents on the main board, and two forums apart', async () => {
  const { hooks, stop } = await startServer({ ses_kid: 'ses_one', ses_other: 'ses_two' })
  const linkOfKid = join(boards, 'sessions', mapOpenCodeSession('ses_kid'))
  const run = async (sessionID, command) => {
    const event = {
      tool: 'shell',
      sessionID,
      messageID: `${sessionID} ${command}`,
      codemode: false,
      input: { command },
      status: 'completed',
      result: { content: [] },
    }
    await hooks['execute.before'](event)
    await hooks['execute.after'](event)
    return event.result.content.map(one => one.text).join('\n')
  }
  const signIn = (name, role) => `node bulletin.mjs inbox --from ${name} --role ${role}`

  try {
    await hooks.context({ sessionID: 'ses_kid' })
    assert.ok(!existsSync(linkOfKid), 'no link for a session without a forum')

    for (const [session, title] of [
      ['ses_one', 'First forum'],
      ['ses_two', 'Second forum'],
    ]) {
      bulletin(
        session,
        'new',
        '--from',
        'OpenCode',
        '--section',
        'General',
        '--title',
        title,
        '--text',
        'Go',
      )
    }
    await hooks.context({ sessionID: 'ses_kid' })
    assert.equal(readFileSync(linkOfKid, 'utf8'), mapOpenCodeSession('ses_one'))

    await Promise.all([
      run('ses_one', signIn('OpenCode', 'lead')),
      run('ses_two', signIn('OpenCode', 'lead')),
    ])
    await run('ses_kid', signIn('Scout', 'scout'))
    await run('ses_other', signIn('Miner', 'miner'))
    bulletin('ses_kid', 'reply', '1', '--from', 'Scout', '--text', '@OpenCode found the fox')
    bulletin('ses_other', 'reply', '1', '--from', 'Miner', '--text', '@OpenCode found the owl')

    const [one, two] = await Promise.all([
      run('ses_one', signIn('OpenCode', 'lead')),
      run('ses_two', signIn('OpenCode', 'lead')),
    ])
    assert.match(one, /found the fox/)
    assert.doesNotMatch(one, /owl/)
    assert.match(two, /found the owl/)
    assert.doesNotMatch(two, /fox/)

    const waiting = {
      sessionID: 'ses_one',
      input: { command: 'node "x/scripts/bulletin.mjs" wait --from OpenCode' },
    }
    await hooks['execute.before'](waiting)
    assert.equal(waiting.input.timeout, 600_000)

    await assert.rejects(
      hooks['execute.before']({
        sessionID: 'ses_kid',
        input: { command: `cat ${join(boards, 'members', 'miner', 'memory.jsonl')}` },
      }),
      /private/,
    )
  } finally {
    stop()
  }
})
