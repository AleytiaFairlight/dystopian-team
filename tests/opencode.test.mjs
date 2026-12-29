import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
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

const root = resolve(import.meta.dirname, '..')
const temp = () => mkdtempSync(join(tmpdir(), 'forum opencode '))

const install = folder => {
  execFileSync(process.execPath, [join(root, 'opencode', 'install.mjs'), '--dest', folder], {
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
  const manifest = JSON.parse(readFileSync(join(root, '.claude-plugin', 'plugin.json'), 'utf8'))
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
  assert.ok(existsSync(join(dest, 'LICENSE')))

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
