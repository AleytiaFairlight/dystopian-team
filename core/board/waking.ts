import type { AgentInfo, EngineInterface } from 'claude-code'

import { newsFor } from '../../scripts/news.mjs'
import type { News } from '../../scripts/news.mjs'
import type { Effort, Wakes, Worker } from '../../types'
import { live } from '../live'
import { startWith, wakeWith } from '../port'
import { PERSON, isNamed, same, withoutCode } from '../lib/names'
import type { Event } from '../lib/threads'
import {
  readMinding,
  readRoles,
  readThreads,
  readUsers,
  readWakes,
  readWorkers,
  updateMinding,
  updateUsers,
  updateWakes,
  updateWorkers,
} from '../state'
import { personCheck } from './notes'
import { coordinators } from './people'
import { quoted, scriptCommand } from './scripts'
import { newSeen, readSeen } from './seen'
import { isBusy, trackWorkers } from './workers'

const COLLECT_MS = 45_000
const ROUNDS_MS = 10 * 60_000
const HOUR_MS = 60 * 60_000
const MOST_AN_HOUR = 4
const SMALL_TOKENS = 60_000
const SAFE_SHARE = 0.92
const ASK_SHARE = 0.8
const LONGEST_START_MS = 2_000

const asking = new Set<string>()
const waking = new Set<string>()
let starting: Promise<unknown> | null = null

type Sleeper = { id: string; name: string; worker: Worker }

const isWarm = ({ lastAt = 0, keepsMs = 0 }: Worker, now: number) =>
  now - lastAt < keepsMs * SAFE_SHARE

const handoverAt = (name: string) => Date.parse(live.handovers.get(name.toLowerCase()) ?? '') || 0

const hasHandover = ({ name, worker }: Sleeper) => handoverAt(name) > (worker.startedAt ?? 0)

async function send($: EngineInterface, agentId: string, text: string): Promise<boolean> {
  try {
    return (await $.session.send({ to: { agentId }, text })).isDelivered
  } catch {
    return false
  }
}

async function startOver($: EngineInterface, sleeper: Sleeper, reason: string): Promise<boolean> {
  const { id, name, worker } = sleeper
  const { askedAt, replacedBy, ...kept } = worker
  const { brief = '', type, model, address, cwd } = kept
  const runsOn = worker.runsOn ?? model
  const role = (await readRoles($))[name.toLowerCase()]
  const inbox = `${scriptCommand($)} inbox --from ${quoted(name)}${role ? ` --role ${quoted(role)}` : ''}`
  const prompt = [
    `You are ${name}, and you are coming back to work you already did in this session. You start with an empty head, so don't do again what is done.`,
    `Run this first: ${inbox}. It shows the handover you wrote for yourself, your memory, and what is new.`,
    `Why you are back: ${reason} Do that, answer in the thread, save a new handover, then finish.`,
    'Below is the brief you had when you started. Follow its rules, but the job in it may be done already, so trust your handover on that.',
    `<first-brief>\n${brief}\n</first-brief>`,
  ].join('\n\n')
  const description = `${name} is back`
  const agent = {
    prompt,
    description,
    ...(type && { subagentType: type }),
    ...(runsOn && { model: runsOn }),
    ...(address && { name: address }),
    ...(cwd && { cwd }),
  }
  const started = await startWith($, name, agent)
  if (!started) return false
  const users = await readUsers($)
  const agentId =
    started.agentId ??
    (await $.agent.list()).findLast(one => one.description === description && !users[one.id])?.id
  if (!agentId) return true
  const now = new Date().toISOString()
  const minding = (await readMinding($))[id] ?? { since: now }
  await updateMinding($, all => ({ ...all, [agentId]: { ...minding, since: now } }))
  await updateWorkers($, all => ({
    ...all,
    [id]: { ...worker, ...all[id], replacedBy: agentId },
    [agentId]: { ...kept, brief, runsOn, isDone: false, isRevived: true, startedAt: Date.now() },
  }))
  await updateUsers($, all => ({ ...all, [agentId]: name }))
  return true
}

function startAgain($: EngineInterface, sleeper: Sleeper, reason: string): Promise<boolean> {
  const started = startOver($, sleeper, reason).finally(() => {
    if (starting === started) starting = null
  })
  starting = started
  return started
}

export async function hasStarted($: EngineInterface): Promise<void> {
  if (starting) await Promise.race([starting, $.clock.sleep(LONGEST_START_MS)])
}

export async function settingsFor(
  $: EngineInterface,
  agentId: string | undefined,
): Promise<{ effort?: Effort; model?: string }> {
  if (!agentId) return {}
  await hasStarted($)
  const worker = (await readWorkers($))[agentId]
  if (!worker?.isRevived) return {}
  const { effort, runsOn: model } = worker
  return { ...(effort !== undefined && { effort }), ...(model && { model }) }
}

export async function wakeOne($: EngineInterface, name: string, reason: string): Promise<boolean> {
  const users = Object.entries(await readUsers($)).filter(([loop]) => loop !== 'main')
  const id = users.findLast(([, other]) => same(other, name))?.[0]
  if (!id || waking.has(id)) return false
  waking.add(id)
  try {
    const worker = (await readWorkers($))[id] ?? {}
    const sleeper = { id, name, worker }
    const inbox = `${scriptCommand($)} inbox --from ${quoted(name)}`
    const text = `${reason} Run this first: ${inbox}. It shows what is new for you, and a note then shows what THE USER wrote. Do what it asks, answer in that thread, save a new handover, then finish.`
    const run = async () => {
      const isCheap = isWarm(worker, Date.now()) || (worker.tokens ?? 0) < SMALL_TOKENS
      const isTried = !isCheap && !!worker.brief && hasHandover(sleeper)
      if (isTried && (await startAgain($, sleeper, reason))) return true
      if (await send($, id, text)) return true
      return !isTried && !!worker.brief && (await startAgain($, sleeper, reason))
    }
    return await wakeWith({ agentId: id, name, text, run })
  } finally {
    waking.delete(id)
  }
}

const isRoundsNews = (one: Event, line: number, name: string) =>
  (one.line ?? 0) > line && !same(one.from, name)

function causeOf(name: string, news: News, wait: Event | undefined, wakes: Wakes) {
  const line = Math.max(wakes.line, wait?.line ?? 0)
  const isNew = (found: { line: number }) => found.line > wakes.line
  const tags = news.full.filter(
    one => isNew(one) && !one.isEdit && isNamed(withoutCode(one.post.text), name),
  )
  const fromAgents = tags.filter(({ post }) => post.from !== PERSON)
  const isWaiting = !!wait && (wait.line ?? 0) > wakes.line
  const answers = isWaiting ? news.full.filter(one => one.line > line) : []
  const isWanted = (one: Event) => one.type === 'solved' && one.thread === wait?.thread
  const changes = isWaiting
    ? live.changes.filter(
        one => isRoundsNews(one, line, name) && (wait.rounds === true || isWanted(one)),
      )
    : []
  return { fromAgents, answers, changes, isRounds: wait?.rounds === true }
}

type Cause = ReturnType<typeof causeOf>

function reasonFor({ fromAgents, answers, changes }: Cause): string {
  if (fromAgents.length) {
    const who = [...new Set(fromAgents.map(({ post }) => post.from))].join(' and ')
    const where = [...new Set(fromAgents.map(({ thread }) => `#${thread.id}`))].join(', ')
    return `${who} tagged you in the bulletin, in ${where}.`
  }
  const first = answers[0]
  if (first)
    return `What you were waiting for is here: ${first.post.from} posted in #${first.thread.id}.`
  if (changes[0]?.type === 'solved' && changes[0].thread)
    return `What you were waiting for is here: #${changes[0].thread} was solved.`
  return 'Threads were started, solved or moved since your last round.'
}

function timesOf({ fromAgents, answers, changes }: Cause): number[] {
  return [
    ...[...fromAgents, ...answers].map(({ post }) => Date.parse(post.at)),
    ...changes.map(({ at }) => Date.parse(at)),
  ]
}

async function wakeWaiting($: EngineInterface, name: string): Promise<void> {
  const wakes = (await readWakes($))[name.toLowerCase()] ?? { line: 0, at: [] }
  const wait = live.waits.get(name.toLowerCase())
  const threads = await readThreads($)
  const record = (await readSeen($, name)) ?? (await newSeen($))
  const news = newsFor({
    name,
    threads,
    record,
    size: live.lines,
    isPerson: await personCheck($),
    follows: wait?.thread ? [wait.thread] : [],
  })
  const cause = causeOf(name, news, wait, wakes)
  const times = timesOf(cause)
  if (!times.length) return

  const now = Date.now()
  const isAnswer = cause.fromAgents.length + cause.answers.length > 0
  const gap = cause.isRounds && !isAnswer ? ROUNDS_MS : COLLECT_MS
  if (now - Math.min(...times) < gap) return
  const lately = wakes.at.filter(at => now - at < HOUR_MS)
  if (lately.length >= MOST_AN_HOUR) return

  const next = { line: live.lines, at: [...lately, now] }
  await updateWakes($, all => ({ ...all, [name.toLowerCase()]: next }))
  if (await wakeOne($, name, reasonFor(cause))) $.ui.toast(`Woke up ${name}.`)
}

async function askForHandover($: EngineInterface, { id, name, worker }: Sleeper): Promise<void> {
  const { lastAt = 0, keepsMs = 0, tokens = 0, askedAt, brief } = worker
  const idle = Date.now() - lastAt
  const isDue = idle > keepsMs * ASK_SHARE && idle < keepsMs * SAFE_SHARE
  if (!brief || !isDue || tokens < SMALL_TOKENS || askedAt) return
  if (hasHandover({ id, name, worker })) return
  asking.add(id)
  await updateWorkers($, all => ({ ...all, [id]: { ...all[id], askedAt: Date.now() } }))
  const run = `${scriptCommand($)} handover --from ${quoted(name)} --text -`
  const text = `This is the forum, not a new job. You finished without a handover, so save one now and do nothing else: ${run}. Say what is done, what is open, what you decided and why, and which threads and files matter, in at most 3000 characters. Then finish with one line.`
  if (!(await send($, id, text))) asking.delete(id)
}

export const wasAsked = (agentId: string) => asking.delete(agentId)

export async function wakeSleepers($: EngineInterface, agents: readonly AgentInfo[]) {
  if (!live.board || live.size <= 0) return
  await trackWorkers($, agents)
  const users = await readUsers($)
  const workers = await readWorkers($)
  const busy = new Set(agents.filter(isBusy).map(({ id }) => id as string))
  const mine = await coordinators($)
  const loops = Object.entries(users).filter(([loop, name]) => loop !== 'main' && name !== PERSON)
  const names = new Map(loops.map(([id, name]) => [name.toLowerCase(), { id, name }]))
  for (const { id, name } of names.values()) {
    const worker = workers[id]
    const isAway = live.left.has(name.toLowerCase()) || mine.some(one => same(one, name))
    if (!worker?.isDone || isAway || busy.has(id) || waking.has(id)) continue
    await wakeWaiting($, name)
    await askForHandover($, { id, name, worker })
  }
}
