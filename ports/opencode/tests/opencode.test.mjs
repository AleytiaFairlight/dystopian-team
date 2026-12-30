import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const repo = resolve(import.meta.dirname, '../../..')
const index = resolve(import.meta.dirname, '../index')
const temp = () => mkdtempSync(join(tmpdir(), 'forum opencode '))

const install = folder => {
  execFileSync(process.execPath, [join(index, 'install.mjs'), '--dest', folder], {
    encoding: 'utf8',
  })
  return join(folder, 'dystopian-team-bundled')
}

const run = (scripts, home, session, file, args, input) =>
  execFileSync(process.execPath, [join(scripts, file), ...args], {
    encoding: 'utf8',
    input,
    env: {
      ...process.env,
      HOME: home,
      USERPROFILE: home,
      CLAUDE_CODE_SESSION_ID: '',
      OPENCODE_SESSION_ID: session,
    },
  }).trim()

test('installer stages a self-contained OpenCode port', () => {
  const folder = temp()
  const skills = join(folder, 'skills')
  const dest = install(skills)
  const manifest = JSON.parse(readFileSync(join(repo, '.claude-plugin', 'plugin.json'), 'utf8'))
  assert.equal(
    readFileSync(join(dest, '.bundle-stamp'), 'utf8').trim(),
    `${manifest.name}@${manifest.version}+opencode`,
  )
  for (const skill of [
    'dystopian-team-start-forum',
    'dystopian-team-how-to',
    'dystopian-team-forum-teams',
  ]) {
    const text = readFileSync(join(dest, skill, 'SKILL.md'), 'utf8')
    assert.ok(text.includes(dest.replaceAll('\\', '/') + '/scripts/'))
    assert.ok(!text.includes('{{DYSTOPIAN_TEAM_ROOT}}'))
    assert.ok(!text.includes('${CLAUDE_PLUGIN_ROOT}'))
  }
  assert.ok(existsSync(join(dest, '.claude-plugin', 'plugin.json')))
  assert.ok(existsSync(join(dest, 'scripts', 'opencode-compat.mjs')))
  assert.ok(existsSync(join(dest, 'scripts', 'opencode-web.mjs')))
  assert.ok(existsSync(join(dest, 'scripts', 'opencode-command.mjs')))
  assert.ok(existsSync(join(dest, 'scripts', 'node20-compat.mjs')))
  assert.ok(existsSync(join(dest, 'scripts', 'faces', 'fantasy.mjs')))
  assert.ok(existsSync(join(dest, 'scripts', 'page', 'client', 'settings.js')))
  assert.ok(existsSync(join(dest, 'scripts', 'page', 'threadlist.mjs')))
  assert.ok(existsSync(join(dest, 'scripts', 'page', 'client', 'unread.js')))
  assert.ok(existsSync(join(dest, 'LICENSE')))
  assert.deepEqual(readdirSync(join(index, '..', 'script')).sort(), [
    'bulletin.mjs',
    'node20-compat.mjs',
    'opencode-command.mjs',
    'opencode-compat.mjs',
    'opencode-web.mjs',
    'serve.mjs',
    'teams.mjs',
    'version.mjs',
  ])
  const command = readFileSync(join(folder, 'commands', 'bulletin.md'), 'utf8')
  assert.ok(command.includes('<!-- dystopian-team-opencode-command -->'))
  assert.ok(command.includes(dest.replaceAll('\\', '/') + '/scripts/opencode-command.mjs'))
  assert.ok(!command.includes('{{DYSTOPIAN_TEAM_ROOT}}'))

  const foreign = temp()
  const blocked = join(foreign, 'dystopian-team-bundled')
  mkdirSync(blocked, { recursive: true })
  writeFileSync(join(blocked, 'keep.txt'), 'mine')
  assert.throws(() => install(foreign))
  assert.equal(readFileSync(join(blocked, 'keep.txt'), 'utf8'), 'mine')
})

test('OpenCode sessions map to one board, subagents post with the board ID, and teams keep agent, model and effort', () => {
  const folder = temp()
  const home = temp()
  mkdirSync(join(home, '.claude'), { recursive: true })
  const dest = install(join(folder, 'skills'))
  const scripts = join(dest, 'scripts')
  const rootId = 'ses_opencodeRootSession0123456789'
  const childId = 'ses_opencodeChildSession9876543210'
  const board = run(scripts, home, rootId, 'teams.mjs', ['session'])
  assert.match(board, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
  assert.equal(run(scripts, home, rootId, 'teams.mjs', ['session']), board)
  assert.notEqual(run(scripts, home, childId, 'teams.mjs', ['session']), board)

  run(scripts, home, rootId, 'bulletin.mjs', [
    'inbox',
    '--from',
    'Claude',
    '--role',
    'lead',
    '--gender',
    'female',
  ])
  run(scripts, home, rootId, 'bulletin.mjs', [
    'category',
    'Reports',
    '--from',
    'Claude',
    '--about',
    'Final answers',
  ])
  assert.match(
    run(scripts, home, rootId, 'bulletin.mjs', [
      'new',
      '--from',
      'Claude',
      '--section',
      'Reports',
      '--title',
      'Kickoff',
      '--text',
      'Let us begin',
    ]),
    /1/,
  )
  run(scripts, home, childId, 'bulletin.mjs', [
    'inbox',
    '--from',
    'Scout',
    '--role',
    'scout',
    '--gender',
    'female',
    '--session',
    board,
  ])
  assert.match(
    run(scripts, home, childId, 'bulletin.mjs', [
      'reply',
      '1',
      '--from',
      'Scout',
      '--text',
      'Found the answer',
      '--session',
      board,
    ]),
    /Replied in #1/,
  )
  const thread = run(scripts, home, rootId, 'bulletin.mjs', ['read', '1', '--session', board])
  for (const text of ['Kickoff', 'Let us begin', 'Found the answer', 'Scout'])
    assert.ok(thread.includes(text))

  const teamInput = JSON.stringify({
    name: 'Test Team',
    theme: 'No theme',
    task: 'Check the bulletin',
    handling: 'look only',
    members: [
      {
        name: 'Alice',
        role: 'scout',
        agent: 'general',
        model: 'opencode-go/test-chat',
        effort: 'high',
        gender: 'female',
        character: 'curious',
      },
    ],
  })
  run(scripts, home, rootId, 'teams.mjs', ['start'], teamInput)
  const files = readdirSync(join(home, '.claude', 'forum-teams')).filter(name =>
    name.endsWith('.json'),
  )
  assert.equal(files.length, 1)
  const team = JSON.parse(readFileSync(join(home, '.claude', 'forum-teams', files[0]), 'utf8'))
  assert.equal(team.runs.at(-1).session, board)
  assert.equal(team.runs.at(-1).outcome, 'running')
  assert.equal(team.members[0].agent, 'general')
  assert.equal(team.members[0].model, 'opencode-go/test-chat')
  assert.equal(team.members[0].effort, 'high')
  assert.equal(team.runs.at(-1).team[0].agent, 'general')
  assert.equal(team.runs.at(-1).team[0].effort, 'high')
})

test('/bulletin helper and the browser reply box post as User', async () => {
  const folder = temp()
  const home = temp()
  mkdirSync(join(home, '.claude'), { recursive: true })
  const dest = install(join(folder, 'skills'))
  const scripts = join(dest, 'scripts')
  const rootId = 'ses_opencodeHumanBox0123456789'
  const board = run(scripts, home, rootId, 'teams.mjs', ['session'])
  run(scripts, home, rootId, 'bulletin.mjs', [
    'inbox',
    '--from',
    'Claude',
    '--role',
    'lead',
    '--gender',
    'female',
  ])
  run(scripts, home, rootId, 'bulletin.mjs', [
    'category',
    'Reports',
    '--from',
    'Claude',
    '--about',
    'Final answers',
  ])
  run(scripts, home, rootId, 'bulletin.mjs', [
    'new',
    '--from',
    'Claude',
    '--section',
    'Reports',
    '--title',
    'Kickoff',
    '--text',
    'Let us begin',
  ])

  assert.match(
    run(scripts, home, rootId, 'opencode-command.mjs', ['reply', '1', 'Hello from the helper']),
    /Replied in #1\./,
  )
  assert.match(
    run(scripts, home, rootId, 'opencode-command.mjs', [
      'new',
      'Human title | Started by the user',
    ]),
    /Started thread 2\./,
  )
  assert.match(
    run(scripts, home, rootId, 'opencode-command.mjs', ['shout', 'Listen up']),
    /Shouted\./,
  )
  assert.ok(
    run(scripts, home, rootId, 'opencode-command.mjs', ['read', '1']).includes(
      'Hello from the helper',
    ),
  )
  assert.ok(run(scripts, home, rootId, 'opencode-command.mjs', []).includes('Human title'))

  const web = join(home, '.claude', 'bulletins', 'web')
  mkdirSync(web, { recursive: true })
  const key = `${randomUUID()}${randomUUID()}`
  writeFileSync(join(web, `${board}.key`), `${key}\n`)
  const port = await new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address()
      const found = typeof address === 'object' && address ? address.port : 0
      probe.close(() => resolve(found))
    })
  })
  const child = spawn(process.execPath, [join(scripts, 'serve.mjs'), String(port)], {
    env: {
      ...process.env,
      HOME: home,
      USERPROFILE: home,
      CLAUDE_CODE_SESSION_ID: '',
      OPENCODE_SESSION_ID: rootId,
    },
    stdio: 'ignore',
  })
  try {
    let ready = false
    for (let tries = 0; tries < 60 && !ready; tries++) {
      try {
        ready = (await fetch(`http://127.0.0.1:${port}/health`)).ok
      } catch {}
      if (!ready) await new Promise(done => setTimeout(done, 100))
    }
    assert.ok(ready, 'page server should start')
    const send = async body => {
      const id = randomUUID()
      const payload = JSON.stringify({ id, board, at: Date.now(), ...body })
      const signature = createHash('sha256').update(`${key}\n${payload}\n${key}`).digest('hex')
      return fetch(`http://127.0.0.1:${port}/${board}/reply`, {
        method: 'POST',
        headers: { origin: `http://127.0.0.1:${port}`, 'content-type': 'application/json' },
        body: JSON.stringify({ id, payload, signature }),
      })
    }
    const reply = await send({ thread: 1, text: 'Hello from the reply box' })
    assert.equal(reply.status, 200)
    const started = await send({
      start: { section: 'Reports', title: 'From the browser', text: 'A new user thread' },
    })
    assert.equal(started.status, 200)
    const page = await (await fetch(`http://127.0.0.1:${port}/${board}`)).text()
    assert.ok(page.includes('Hello from the reply box'))
    assert.ok(page.includes('From the browser'))
    const read = run(scripts, home, rootId, 'bulletin.mjs', ['read', '1', '--session', board])
    assert.ok(read.includes('Hello from the reply box'))
    assert.ok(read.includes('User'))

    const teamInput = JSON.stringify({
      name: 'Test Team',
      theme: 'No theme',
      task: 'Test the team page',
      handling: 'look only',
      members: [
        {
          name: 'Alice',
          role: 'scout',
          agent: 'general',
          model: 'opencode-go/test-chat',
          effort: 'high',
          gender: 'female',
          character: 'curious',
        },
      ],
    })
    run(scripts, home, rootId, 'teams.mjs', ['start'], teamInput)
    const teamFile = join(home, '.claude', 'forum-teams', 'test-team.json')
    const readTeam = () => JSON.parse(readFileSync(teamFile, 'utf8'))
    const staff = async body => {
      const response = await send({ staff: body })
      const text = await response.text()
      assert.equal(response.status, 200, text)
      return text
    }

    assert.match(
      await staff({ act: 'hire', team: 'Test Team', person: { role: 'Scout', model: 'general' } }),
      /Opening \w+ for a Scout on general/,
    )
    const opening = readTeam().openings[0].id
    assert.match(
      await staff({ act: 'close', team: 'Test Team', opening }),
      /The opening for a Scout is gone\./,
    )
    assert.deepEqual(readTeam().openings, [])
    assert.match(
      await staff({
        act: 'hire',
        team: 'Test Team',
        person: {
          name: 'Bob',
          role: 'Scout',
          model: 'general',
          gender: 'male',
          character: 'eager',
          reportsTo: 'Alice',
        },
      }),
      /Bob joined Test Team as Scout/,
    )
    assert.equal(readTeam().members.find(one => one.name === 'Bob').reportsTo, 'Alice')
    assert.match(
      await staff({ act: 'rename', team: 'Test Team', title: 'Renamed Team', badge: 'rocket' }),
      /Test Team is now called Renamed Team\./,
    )
    assert.equal(readTeam().name, 'Renamed Team')
    assert.equal(readTeam().badge, 'rocket')
    assert.equal(
      await staff({ act: 'nickname', team: 'Renamed Team', name: 'Alice', title: 'Ali' }),
      'Alice is shown as Ali.',
    )
    assert.equal(readTeam().members.find(one => one.name === 'Alice').nickname, 'Ali')
    assert.match(
      await staff({
        act: 'leave',
        team: 'Renamed Team',
        name: 'Bob',
        how: 'retired',
        reason: 'done',
      }),
      /Bob is retired\./,
    )
    assert.equal(readTeam().members.find(one => one.name === 'Bob').status, 'retired')
    assert.match(
      await staff({ act: 'rehire', team: 'Renamed Team', name: 'Bob' }),
      /Bob is back in Renamed Team as Scout\./,
    )
    assert.equal(readTeam().members.find(one => one.name === 'Bob').status, undefined)
  } finally {
    child.kill()
    await new Promise(done => setTimeout(done, 500))
  }
})
