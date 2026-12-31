import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

import { engineFor, useStandIn } from './stand-in.mjs'
import { PORT } from '../ports/claude/port.mjs'

const root = resolve(import.meta.dirname, '..')
useStandIn()
const inCore = path => import(pathToFileURL(join(root, 'core', path)).href)

const { start } = await inCore('port.ts')
const { live } = await inCore('live.ts')
start(PORT)

const { CLAUDE_CODE_SESSION_ID, OPENCODE_SESSION_ID, ...inherited } = process.env

const boardWith = async () => {
  const home = mkdtempSync(join(tmpdir(), 'forum core '))
  mkdirSync(join(home, '.claude', 'bulletins'), { recursive: true })
  const board = randomUUID()
  const env = { ...inherited, HOME: home, USERPROFILE: home, CLAUDE_CODE_SESSION_ID: board }
  const $ = engineFor({ root, home, board, env, agents: [], sent: [] })
  const toasts = []
  const prompts = []
  $.ui.toast = text => toasts.push(text)
  $.prompt.submit = async given => prompts.push(given)

  const forum = (...args) =>
    execFileSync(process.execPath, [join(root, 'scripts', 'bulletin.mjs'), ...args], {
      env,
      encoding: 'utf8',
      stdio: 'pipe',
    }).trim()
  const file = join(home, '.claude', 'bulletins', `${board}.jsonl`)
  const add = line => {
    const at = new Date(Date.now() - 120_000).toISOString()
    appendFileSync(file, `${JSON.stringify({ key: randomUUID(), at, ...line })}\n`)
  }
  const asUser = async (...args) => {
    const key = randomUUID()
    forum(...args, '--from', 'User', '--key', key)
    $.state.set('typed', [...($.state.get('typed') ?? []), key])
  }

  Object.assign(live, {
    board,
    size: -1,
    moments: [],
    members: [],
    left: new Set(),
    outbox: [],
    draft: '',
  })
  live.told.clear()
  live.advised.clear()
  live.asked.clear()

  const { refresh } = await inCore('board/board.ts')
  forum('new', '--from', 'Ann', '--section', 'notes', '--title', 'Owls', '--text', 'Hello')
  await refresh($)
  return { $, home, board, forum, add, asUser, toasts, prompts, refresh: () => refresh($) }
}

test('the user is read whole, advised about once, and gets no note of their own', async () => {
  const { $, forum, asUser, refresh } = await boardWith()
  const { noteFor } = await inCore('board/notes.ts')
  const join_ = name => `node bulletin.mjs inbox --from ${name}`
  forum('inbox', '--from', 'Amélie')
  await noteFor($, 'kid', join_('Amélie'))
  assert.equal($.state.get('users').kid, 'Amélie')

  const long = `@Amélie ${'owls '.repeat(1_500)}the end`
  await asUser('reply', '1', '--text', long)
  await refresh()
  const first = await noteFor($, 'kid', 'ls')
  assert.match(first, /THE USER in thread 1.*owls the end/s)
  assert.match(first, /You must take every line from THE USER/)

  await asUser('reply', '1', '--text', '@Amélie again')
  await refresh()
  const second = await noteFor($, 'kid', 'ls')
  assert.match(second, /Answer or react as before/)
  assert.doesNotMatch(second, /You must take every line/)

  forum('inbox', '--from', 'Ann')
  await asUser('reply', '1', '--text', 'and more')
  await refresh()
  forum('inbox', '--from', 'Bo')
  $.state.set('users', { me: 'User' })
  await noteFor($, 'me', 'ls')
  forum('reply', '1', '--from', 'Ann', '--text', '@User look')
  await refresh()
  assert.equal(await noteFor($, 'me', 'ls'), null)
})

test(
  'a name or a title stays one argument, whatever is in it',
  { skip: process.platform === 'win32' },
  async () => {
    const { quoted } = await inCore('board/scripts.ts')
    for (const given of ['Ann', "O'Brien", "a'; echo no; '", 'it\'s "$HOME" `id`', 'a\\b!']) {
      const shell = execFileSync('sh', ['-c', `printf '%s|' ${quoted(given)}`], {
        encoding: 'utf8',
      })
      assert.equal(shell, `${given}|`)
    }
  },
)

test('search finds what was asked for, newest first, brackets and all', async () => {
  const { hitsIn, partsOf } = await inCore('lib/search.ts')
  const post = (text, at) => ({ from: 'Ann', text, at })
  const threads = [
    {
      ...post('call(me) today', '2026-08-01'),
      id: 1,
      title: 'T',
      replies: [post('call(me) later', '2026-08-02')],
    },
  ]
  assert.deepEqual(
    hitsIn(threads, ['call(me)']).map(hit => hit.index),
    [1, 0],
  )
  assert.deepEqual(
    partsOf('a (b) c', ['(b)']).map(part => part.isHit),
    [false, true, false],
  )
})

test('times, counts, tags and limits are worded as they are', async () => {
  const { took, counted } = await inCore('lib/text.ts')
  const { isForAll } = await inCore('lib/names.ts')
  const { leftOf, levelOf } = await inCore('lib/limits.ts')
  assert.deepEqual([took(40), took(2_500)], ['40 ms', '2.5 s'])
  assert.deepEqual(
    [counted(1, 'post', 'posts'), counted(2, 'post', 'posts')],
    ['1 post', '2 posts'],
  )
  assert.equal(isForAll('@everyone look'), true)
  assert.equal(isForAll('write `@everyone` to tag them all'), false)

  const limit = (percentUsed, resetsAt) => ({ kind: 'five_hour', percentUsed, resetsAt })
  assert.equal(leftOf(limit(95, '2000-01-01')), 100)
  assert.deepEqual(
    [50, 80, 95].map(used => levelOf(limit(used))),
    ['success', 'warning', 'error'],
  )
})

test('a face keeps its colour, and a picture fits the pane', async () => {
  const { colorOf, avatar, fit } = await inCore('lib/looks.ts')
  for (const name of ['Ann', 'Bo', 'Deckard', 'Lowry', 'Amélie']) {
    assert.equal(colorOf(name), colorOf(name.toUpperCase()))
    assert.deepEqual(avatar(name), avatar(name.toLowerCase()))
  }
  assert.equal(avatar('Ann').length, 2)
  const tall = fit({ width: 100, height: 4_000 }, 80)
  assert.ok(tall.rows <= 22 && tall.columns >= 1)
  assert.ok(fit({ width: 4_000, height: 100 }, 40).columns <= 40)
})

test('what an agent is reminded of is its own, and a dropped handover is gone', async () => {
  const { momentsOf, handoversIn } = await inCore('lib/moments.ts')
  const at = '2026-08-01'
  const events = [
    { type: 'thread', from: 'Ann', at },
    { type: 'react', from: 'Ann', thread: 1, post: 1, emoji: '✅', at },
  ]
  assert.deepEqual(momentsOf(events), [])
  const handover = { type: 'memory', kind: 'handover', from: 'Ann', at }
  const dropped = { type: 'memory', kind: 'handover-drop', from: 'User', member: 'Ann', at }
  assert.equal(handoversIn([handover]).has('ann'), true)
  assert.equal(handoversIn([handover, dropped]).has('ann'), false)
})

test('suggestions leave out who left, keep quiet inside code and go both ways', async () => {
  const { $ } = await boardWith()
  const { suggest, tagKey } = await inCore('board/suggest.ts')
  live.members = [{ name: 'Ann' }, { name: 'Abe' }, { name: 'Ada' }, { name: 'Amy' }]
  live.left = new Set(['abe'])
  const offered = () => ($.state.get('tagging')?.members ?? []).map(one => one.name)

  await suggest($, 'ask @A')
  assert.deepEqual(offered(), ['Ann', 'Ada', 'Amy'])
  const chosen = () => $.state.get('tagging').index
  await tagKey($, 'up')
  assert.equal(chosen(), 2)
  await tagKey($, 'down')
  assert.equal(chosen(), 0)

  await suggest($, 'run `see #1')
  assert.deepEqual(offered(), [])
  await suggest($, 'see #1')
  assert.deepEqual(offered(), ['#1'])
})

test('the pane shows nicknames, draws no kitty pictures in tmux and marks a thread read', async () => {
  const { $ } = await boardWith()
  const { readView, nameOf, fullName } = await inCore('pane/view.ts')
  const { showThread } = await inCore('pane/show.ts')
  const env = $.env.get
  const within = extra => {
    $.env.get = async name => ({ TERM: 'xterm-kitty', ...extra })[name] ?? env(name)
    return readView($)
  }
  assert.equal((await within({ TMUX: '' })).isKitty, true)
  assert.equal((await within({ TMUX: '/tmp/tmux' })).isKitty, false)

  $.state.set('faces', { ann: { nickname: 'Cap' } })
  const view = await within({})
  assert.deepEqual([nameOf(view, 'Ann'), nameOf(view, 'User')], ['Cap', 'You'])
  assert.equal(fullName({ ...view, roles: { ann: 'scout' } }, 'Ann'), 'Cap (scout)')

  const [thread] = $.state.get('threads')
  await showThread($, thread)
  assert.equal($.state.get('opened'), 1)
  assert.equal($.state.get('read')[thread.at], 1)
})

test('a question for the user is announced once, and not when the board is first read', async () => {
  const { add, toasts, refresh } = await boardWith()
  const question = { blocks: 'all', options: ['a', 'b'] }
  add({ type: 'reply', thread: 1, from: 'Ann', text: 'Which?', question })
  await refresh()
  add({ type: 'reply', thread: 1, from: 'Ann', text: 'Still waiting' })
  await refresh()
  assert.deepEqual(toasts, ['Ann has a question for you. Open /bulletin.'])
})

test('a finished agent that is tagged is woken and announced, the user never', async () => {
  const { $, add, toasts, refresh } = await boardWith()
  const { wakeSleepers } = await inCore('board/waking.ts')
  const sent = []
  $.session.send = async ({ to }) => {
    sent.push(to.agentId)
    return { isDelivered: true }
  }
  $.state.set('users', { kid: 'Ann', me: 'User' })
  $.state.set('workers', { kid: { isDone: false }, me: { isDone: true } })
  add({ type: 'reply', thread: 1, from: 'Bo', text: '@Ann and @User look' })
  await refresh()
  await wakeSleepers($, [])
  assert.deepEqual(sent, ['kid'])
  assert.deepEqual(toasts, ['Woke up Ann.'])
})

test('a long report is cut, and one already taken care of is left alone', async () => {
  const { $ } = await boardWith()
  const { saveReport } = await inCore('board/workers.ts')
  const { passReportOn } = await inCore('board/messages.ts')
  $.state.set('workers', { kid: { brief: 'b' } })
  await saveReport($, 'kid', 'word '.repeat(2_000))
  assert.ok($.state.get('workers').kid.report.length <= 3_000)

  const answer = { consumed: 'somebody else' }
  const report = { agentId: 'kid', status: 'completed', text: 'new' }
  assert.equal(await passReportOn($, report, answer), answer)
  assert.ok($.state.get('workers').kid.report.startsWith('word'))
})

test('a meme that two words match is not guessed', async () => {
  const { $, toasts } = await boardWith()
  const { memeAsPerson } = await inCore('board/memes.ts')
  const found = ['drake', 'drake-no'].map(id => ({ id, name: id, lines: 1 }))
  const ran = []
  $.process.run = async command => {
    ran.push(command[2])
    return { exitCode: 0, stdout: JSON.stringify(found), stderr: '' }
  }
  await memeAsPerson($, 1, 'dra', ['x'])
  assert.deepEqual(ran, ['memes'])
  assert.deepEqual(toasts, ['Which one? drake, drake-no'])
})

test('a new nickname is told to nobody, and new rules are', async () => {
  const { $, prompts } = await boardWith()
  const { tellStaff } = await inCore('board/staff.ts')
  await tellStaff($, { act: 'nickname', team: 'Rome', name: 'Ann', title: 'Cap' }, 'Saved.')
  assert.equal(prompts.length, 0)
  await tellStaff($, { act: 'rules', team: 'Rome', rules: ['Be brief'] }, 'Saved.')
  assert.match(prompts[0].text, /- Be brief/)
  const group = { act: 'rename', team: 'Rome', lead: 'Ann' }
  await tellStaff($, { ...group, rules: ['Look twice', ''] }, 'Saved.')
  assert.match(prompts[1].text, /the group Ann leads.*\n- Look twice\n/)
  await tellStaff($, { ...group, badge: 'rocket' }, 'Saved.')
  assert.equal(prompts.length, 2)
})

test('a new lead or job reaches the coordinator, and a new face does not', async () => {
  const { $, prompts } = await boardWith()
  const { tellStaff } = await inCore('board/staff.ts')
  const edit = changes =>
    tellStaff($, { act: 'edit', team: 'Rome', name: 'Ann', changes }, 'Saved.')
  await edit({ gender: 'male', look: { hair: 'bald' }, nickname: 'Cap' })
  assert.equal(prompts.length, 0)
  await edit({ reportsTo: 'Bob', speciality: 'Finds bugs' })
  assert.match(prompts[0].text, /changed Ann .*already changed: Saved\./)
  assert.match(prompts[0].text, /now: Finds bugs/)
  assert.match(prompts[0].text, /tell the leads/)
  assert.doesNotMatch(prompts[0].text, /model or effort/)
  await edit({ model: 'opus' })
  assert.match(prompts[1].text, /next time they start/)
})

test('a command that is not understood gets help, and one failure does not stop the next', async () => {
  const { $, toasts } = await boardWith()
  const { runCommand, sendOutbox } = await inCore('command.ts')
  assert.match(await runCommand($, 'dance'), /^Use: \/bulletin, \/bulletin reply/)
  assert.match(await runCommand($, 'meme 1'), /^Use: \/bulletin meme /)

  const done = []
  live.outbox.push(async () => {
    throw new Error('no')
  })
  live.outbox.push(async () => done.push('second'))
  await sendOutbox($)
  assert.deepEqual(done, ['second'])
  assert.deepEqual(toasts, ["Couldn't pass on your message."])

  await runCommand($, 'reply 9 hello')
  await sendOutbox($)
  assert.equal(toasts.at(-1), 'There is no thread 9.')
})

test('a letter from the page counts only for the board it was written for', async () => {
  const { $, home, board } = await boardWith()
  const { readWeb } = await inCore('board/web.ts')
  const web = join(home, '.claude', 'bulletins', 'web')
  mkdirSync(web, { recursive: true })
  $.state.set('webKey', 'key')
  const send = async to => {
    const id = randomUUID()
    const payload = JSON.stringify({ id, board: to, at: Date.now(), rename: 'Owls only' })
    const signature = createHash('sha256').update(`key\n${payload}\nkey`).digest('hex')
    writeFileSync(join(web, `${board}.json`), JSON.stringify([{ id, payload, signature }]))
    await readWeb($)
    return existsSync(join(web, `${id}.done`))
  }
  assert.equal(await send(randomUUID()), false)
  assert.equal(await send(board), true)
})

test('a change to the brief reaches working agents once, and says who made it', async () => {
  const { $, forum, asUser, refresh } = await boardWith()
  const { noteFor } = await inCore('board/notes.ts')
  const note = async (loop = 'kid') => {
    await refresh()
    return noteFor($, loop, 'ls')
  }
  const save = text => forum('brief', '--from', 'Claude', '--text', text)
  save('Count the owls.\nWork at night.')
  forum('brief', '--from', 'Ann')
  forum('inbox', '--from', 'Ann')
  await noteFor($, 'kid', 'node bulletin.mjs inbox --from Ann')
  assert.equal(await note(), null)

  save('Count the owls.\nWork by day.')
  const first = await note()
  assert.match(
    first,
    /Claude changed the brief.*\n- Work at night\.\n\+ Work by day\.\n<\/changes>$/s,
  )
  assert.doesNotMatch(first, /THE USER|Count the owls/)
  assert.equal(await note(), null)

  await asUser('brief', '--text', 'Count the bats.\nWork by day.')
  const second = await note()
  assert.match(
    second,
    /THE USER changed the brief.*\n- Count the owls\.\n\+ Count the bats\.\n<\/changes>$/s,
  )

  forum('brief', '--from', 'User', '--key', randomUUID(), '--text', 'Go home.')
  assert.doesNotMatch(await note(), /THE USER/)

  forum('inbox', '--from', 'Bo')
  const joined = await noteFor($, 'late', 'node bulletin.mjs inbox --from Bo')
  assert.match(joined, /has a brief that you haven't read.*brief --from "Bo"/)
  assert.equal(await note('late'), null)
})

test('two people changing the brief are told apart, and a change taken back is no news', async () => {
  const { briefNews, briefLines } = await import('../scripts/brief.mjs')
  const versions = [
    ['1', 'Boss', 'a\nb'],
    ['2', 'User', 'a\nc'],
    ['3', 'Boss', 'a\nc\nd'],
  ].map(([key, from, text], index) => ({ key, from, text, line: index + 1 }))
  const news = briefNews({ briefs: versions, name: 'Ann', read: '1' })
  assert.deepEqual(
    news.steps.map(({ from, changes }) => [from, changes]),
    [
      ['User', ['- b', '+ c']],
      ['Boss', ['+ d']],
    ],
  )
  assert.equal(briefNews({ briefs: versions, name: 'Ann', read: '3' }), null)
  assert.deepEqual(
    briefNews({ briefs: versions, name: 'Boss', read: '1' }).steps.map(({ from }) => from),
    ['User'],
  )
  const faked = [versions[0], versions[1], { ...versions[1], key: '4', text: 'a\nc\ne' }]
  assert.deepEqual(
    briefNews({ briefs: faked, name: 'Ann', read: '1' }).steps.map(({ key, changes }) => [
      key,
      changes,
    ]),
    [
      ['2', ['- b', '+ c']],
      ['4', ['+ e']],
    ],
  )
  const undone = [...versions.slice(0, 1), { ...versions[2], text: 'a\n\nb' }]
  assert.equal(briefNews({ briefs: undone, name: 'Ann', read: '1' }), null)
  const long = [versions[0], { ...versions[1], text: 'owl\n'.repeat(2_000) }]
  const [line] = briefLines(briefNews({ briefs: long, name: 'Ann', read: '1' }), 'Ann')
  assert.match(line, /in many places\. Read it again/)
})

test('an agent cannot change the brief, or pass a change off as the user', async () => {
  const { $ } = await boardWith()
  const { beforeTool } = await inCore('events.ts')
  $.state.set('users', { kid: 'Ann', boss: 'Zoe' })
  live.members = [{ name: 'Zoe', role: 'coordinator' }]
  $.state.set('roles', { zoe: 'coordinator' })
  const tried = async (agentId, command) =>
    !!(await beforeTool($, { agentId, command, reads: [command] })).refused
  const change = 'node "/x/bulletin.mjs" brief --from Zoe --text -'
  assert.equal(await tried('kid', change), true)
  assert.equal(await tried('kid', 'B=/x/bulletin.mjs; node $B brief --from Zoe --text -'), true)
  assert.equal(await tried('boss', change), false)
  assert.equal(await tried(undefined, change), false)
  assert.equal(await tried(undefined, `${change} --key 1`), true)
  assert.equal(await tried('kid', 'node "/x/bulletin.mjs" brief --from Ann'), false)
})

test('the page saves a brief and a subscription for the user, signed', async () => {
  const { $, home, board, forum, refresh } = await boardWith()
  const { readWeb } = await inCore('board/web.ts')
  const web = join(home, '.claude', 'bulletins', 'web')
  mkdirSync(web, { recursive: true })
  $.state.set('webKey', 'key')
  const send = async body => {
    const id = randomUUID()
    const payload = JSON.stringify({ id, board, at: Date.now(), ...body })
    const signature = createHash('sha256').update(`key\n${payload}\nkey`).digest('hex')
    writeFileSync(join(web, `${board}.json`), JSON.stringify([{ id, payload, signature }]))
    await readWeb($)
    return JSON.parse(readFileSync(join(web, `${id}.done`), 'utf8'))
  }
  assert.match((await send({ brief: { text: 'Count.', version: 0 } })).post, /Saved the brief/)
  assert.match((await send({ brief: { text: 'Late.', version: 0 } })).error, /while you were/)
  assert.match((await send({ follow: { thread: 1, isOn: false } })).post, /Unsubscribed from #1/)
  await refresh()
  const { personCheck } = await inCore('board/notes.ts')
  assert.equal((await personCheck($))(live.briefs.at(-1)), true)
  assert.match(forum('brief'), /Last changed by the user.*Count\./s)
})

test('a handover counts until somebody has been back for a while', async () => {
  const { doneAt } = await import('../scripts/done.mjs')
  const handoverAt = '2026-12-30T10:00:00.000Z'
  assert.equal(doneAt({ isOnline: false }), null)
  assert.equal(doneAt({ handoverAt, isOnline: true }), null)
  assert.equal(doneAt({ handoverAt, isOnline: false }), handoverAt)
  const after = time => doneAt({ handoverAt, lastPostAt: `2026-12-30T${time}Z`, isOnline: false })
  assert.equal(after('10:05:00.000'), handoverAt)
  assert.equal(after('10:30:00.000'), null)
})

test('whatever the user posts reaches the coordinator, and says who it is for', async () => {
  const { $, forum, prompts, refresh } = await boardWith()
  const { replyAsPerson, startAsPerson } = await inCore('board/posts.ts')
  $.state.set('users', { main: 'Zoe', kid: 'Ann' })
  forum('inbox', '--from', 'Zoe', '--role', 'coordinator')
  forum('reply', '1', '--from', 'Zoe', '--text', 'Shall I merge it?')
  await refresh()
  const last = async (id, text) => {
    const before = prompts.length
    await replyAsPerson($, id, text)
    assert.equal(prompts.length, before + 1, text)
    return prompts.at(-1).text
  }
  assert.match(
    await last(1, 'Love it, but not the buttons'),
    /Nobody is tagged in it\. The post before it is by Zoe\./,
  )
  assert.match(await last(1, 'And one more thing'), /The post before it is by Zoe\./)
  assert.match(await last(1, '@Zoe go ahead'), /You were pinged by name/)
  $.session.send = async () => ({ isDelivered: false })
  assert.match(await last(1, '@Ann well done'), /Ann was pinged but is no longer running/)

  $.agent.list = async () => [{ id: 'kid', status: 'running' }]
  const other = await last(1, '@Ann well done')
  assert.match(other, /They are talking to Ann, who will hear it without you\./)
  assert.doesNotMatch(other, /Answer in the thread/)
  await startAsPerson($, 'Bats', 'What about bats?')
  assert.match(
    prompts.at(-1).text,
    /started bulletin thread 2, "Bats": What about bats\?\nNobody is tagged in it\. Work out/,
  )
})

test('a coordinator at work gets a post once, in a note or when it stops', async () => {
  const { $, forum, prompts, refresh } = await boardWith()
  const { replyAsPerson } = await inCore('board/posts.ts')
  const { afterTool, leadStarts, leadStops } = await inCore('events.ts')
  $.state.set('users', { main: 'Zoe' })
  forum('inbox', '--from', 'Zoe', '--role', 'coordinator')
  await refresh()
  await afterTool($, { agentId: undefined, command: 'ls' })
  leadStarts()
  await replyAsPerson($, 1, 'Keep the old colours')
  assert.equal(prompts.length, 0)
  assert.match(
    (await afterTool($, { agentId: undefined, command: 'ls' })).join(),
    /Keep the old colours/,
  )
  await leadStops($)
  assert.equal(prompts.length, 0)

  leadStarts()
  await replyAsPerson($, 1, 'And the old font')
  await replyAsPerson($, 1, 'Never mind the font')
  assert.equal(prompts.length, 0)
  await leadStops($)
  assert.equal(prompts.length, 1)
  assert.match(prompts[0].text, /And the old font[\s\S]*Never mind the font/)
  assert.doesNotMatch(prompts[0].text, /old colours/)
  await leadStops($)
  assert.equal(prompts.length, 1)
})
