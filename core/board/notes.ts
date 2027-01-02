import type { EngineInterface } from 'claude-code'

import { briefLines, briefNews } from '../../scripts/brief.mjs'
import { SHOWN, SHOWN_IF_TAGGED, newsFor, notedAfter, shortLine } from '../../scripts/news.mjs'
import type { Found } from '../../scripts/news.mjs'
import type { Message } from '../../types'
import { live } from '../live'
import { PERSON, RUNS_SCRIPT, isNamed } from '../lib/names'
import { counted, cut } from '../lib/text'
import { messagesOf } from '../lib/threads'
import {
  readMinding,
  readRoles,
  readShouts,
  readThreads,
  readTyped,
  readUsers,
  updateMinding,
  updateUsers,
} from '../state'
import { refresh } from './board'
import { newSeen, readSeen, saveSeen, takeMark } from './seen'

const FROM_OTHERS = 5
const SIGNED = /--from[= ]+(?:"([^"]+)"|'([^']+)'|([^\s"'`;|&()<>]+))/g

const ADVICE_FOR_MAIN =
  'Take what the user says into account in how you run the group. Answer when they talk to you or to nobody in particular. When they talk to somebody else, stay out of it unless you are needed, and do not mention it.'
const ADVICE =
  'You must take every line from THE USER into account before you carry on: change what you are doing if it affects your work, and answer in that thread if it concerns you. If it does not, react to it so the user knows you read it. For lines from other agents, reply if you can add something or disagree, otherwise react.'
const REMINDER = 'Lines from THE USER come first. Answer or react as before.'
const FOR_EVERYONE =
  ' Lines to @everyone are meant for you too: answer in that thread if you have something to say, otherwise react so they know you read it.'
const FOR_SHOUTS =
  ' The shoutbox is for the whole team: follow it from now on, and never answer there.'

type Origin = { from: string; key?: string | undefined; line?: number | undefined }
type IsPerson = (post: Origin) => boolean

async function nameIn($: EngineInterface, command: string): Promise<string | undefined> {
  if (!RUNS_SCRIPT.test(command)) return undefined
  for (const [, ...found] of command.matchAll(SIGNED)) {
    const name = found.find(Boolean)
    if (name && (await takeMark($, name))) return name
  }
  return undefined
}

async function signIn($: EngineInterface, loop: string, claimed: string): Promise<void> {
  await updateUsers($, now => (now[loop] === claimed ? now : { ...now, [loop]: claimed }))
  if (claimed === PERSON || (await readMinding($))[loop]) return
  const since = new Date().toISOString()
  await updateMinding($, now => ({ ...now, [loop]: { since } }))
}

export async function personCheck($: EngineInterface): Promise<IsPerson> {
  const typed = new Set(await readTyped($))
  return ({ key, line }) => !!key && !!line && typed.has(key) && live.keyLines.get(key) === line
}

function wordsFor(name: string, { thread, post, number }: Found, isPerson: IsPerson): string {
  const { text } = post
  const most = isNamed(text, name) ? SHOWN_IF_TAGGED : SHOWN
  if (text.length <= most || isPerson(post)) return text
  return `${cut(text, most)}... [there is more, see it with: read ${thread.id} ${number}]`
}

function lineOf(name: string, found: Found, isPerson: IsPerson, roles: Record<string, string>) {
  const { thread, post, number, isEdit } = found
  const role = roles[post.from.toLowerCase()]
  const author = role ? `${post.from} (${role})` : post.from
  const who = isPerson(post) ? 'THE USER' : author
  const images = (post.images ?? []).map(one => ` [image: ${one.alt}, ${one.path}]`).join('')
  const files = (post.files ?? []).map(one => ` [file: ${one.name}, ${one.path}]`).join('')
  const asks = post.question ? ' asks the user' : ''
  const { edited } = post
  const editor =
    edited && isPerson({ from: edited.by, key: edited.key, line: edited.line })
      ? 'THE USER'
      : edited?.by
  const place = `in thread ${thread.id}, "${thread.title}"`
  const start = isEdit
    ? `${editor} edited message ${number} by ${who} ${place}, so read it again`
    : `${who}${asks}${post.everyone ? ' to @everyone' : ''} ${place}`
  return `- ${start}: ${wordsFor(name, found, isPerson)}${images}${files}`
}

const isFromPerson = ({ post, isEdit }: Found, isPerson: IsPerson) =>
  isPerson(post) ||
  (isEdit &&
    !!post.edited &&
    isPerson({ from: post.edited.by, key: post.edited.key, line: post.edited.line }))

async function provenIn($: EngineInterface, lines: number[], isPerson: IsPerson) {
  const wanted = new Set(lines)
  const places = (await readThreads($)).flatMap(thread =>
    messagesOf(thread).flatMap((post, index) => {
      const isWritten = wanted.has(post.line ?? 0) && isPerson(post)
      const { edited } = post
      const isChanged =
        edited &&
        wanted.has(edited.line) &&
        isPerson({ from: edited.by, key: edited.key, line: edited.line })
      return isWritten || isChanged ? [`thread ${thread.id}, message ${index + 1}`] : []
    }),
  )
  const isShouted = (post: Message) => wanted.has(post.line ?? 0) && isPerson(post)
  const hasShouts = (await readShouts($)).some(isShouted)
  const hasBrief = live.briefs.some(one => wanted.has(one.line ?? 0) && isPerson(one))
  return [
    ...places,
    ...(hasShouts ? ['the lines from the shoutbox'] : []),
    ...(hasBrief ? ['the last change to the brief'] : []),
  ]
}

async function stampNow($: EngineInterface): Promise<string> {
  const edits = (await readThreads($)).flatMap(messagesOf).flatMap(({ edited }) => edited ?? [])
  const waiting = edits.filter(({ at }) => Date.now() - Date.parse(at) < 60_000)
  return `${live.board} ${live.lines} ${waiting.length}`
}

const adviceFor = (loop: string, isMain: boolean, hasPerson: boolean) => {
  if (live.advised.has(loop)) return REMINDER
  if (hasPerson) live.advised.add(loop)
  return isMain ? ADVICE_FOR_MAIN : ADVICE
}

export async function noteFor(
  $: EngineInterface,
  agentId: string | undefined,
  command: string,
): Promise<string | null> {
  const loop = agentId ?? 'main'
  const isMain = loop === 'main'
  const claimed = await nameIn($, command)
  if (claimed) await signIn($, loop, claimed)
  const name = claimed ?? (await readUsers($))[loop]
  if (!name || name === PERSON) return null
  if (claimed) await refresh($)

  const stamp = await stampNow($)
  if (!claimed && live.told.get(loop) === stamp) return null
  live.told.set(loop, stamp)

  const size = live.lines
  const known = await readSeen($, name)
  if (!known) {
    await saveSeen($, name, { ...(await newSeen($)), notes: size, edits: size })
    return null
  }

  const isPerson = await personCheck($)
  const news = newsFor({
    name,
    threads: await readThreads($),
    shouts: isMain ? [] : (await readShouts($)).filter(isPerson),
    record: known,
    size,
    isMain,
    isPerson,
    since: known.notes,
  })
  const proven = RUNS_SCRIPT.test(command) ? await provenIn($, known.just, isPerson) : []
  const brief = briefNews({ briefs: live.briefs, name, read: known.brief })
  const toldOf = brief ? (live.briefs.at(-1)?.key ?? '') : known.brief
  await saveSeen($, name, { ...notedAfter(known, news, size), brief: toldOf, just: [] })

  const fromPerson = news.full.filter(one => isFromPerson(one, isPerson))
  const isTheirs = brief?.steps.some(isPerson) ?? false
  const hasPerson = isTheirs || fromPerson.length + news.loud.length + proven.length > 0
  const proof = proven.length
    ? `These were really written or picked by THE USER: ${proven.join('; ')}.`
    : ''
  const changed = brief
    ? briefLines(brief, name, step => (isPerson(step) ? 'THE USER' : step.from)).map(
        line => `- ${line}`,
      )
    : []
  if (news.count === 0 && changed.length) {
    const words = [
      `Bulletin, for ${name}: the brief of the team. Go by it from now on.`,
      proof,
      isTheirs ? adviceFor(loop, isMain, true) : '',
    ]
    return `${words.filter(Boolean).join(' ')}\n${changed.join('\n')}`
  }
  if (news.count === 0) return proof ? `Bulletin: ${proof} ${adviceFor(loop, isMain, true)}` : null

  const roles = await readRoles($)
  const fromOthers = news.full.filter(one => !fromPerson.includes(one) && !one.post.everyone)
  const left = fromOthers.slice(0, -FROM_OTHERS)
  const lines = news.full
    .filter(one => !left.includes(one))
    .map(one => lineOf(name, one, isPerson, roles))
  const spoken = news.loud.map(post => `- THE USER to everyone, in the shoutbox: ${post.text}`)
  const older = left.length
    ? [
        `- Older ones, each with read <thread> <message>: ${left.map(one => `${one.thread.id} ${one.number}`).join(', ')}`,
      ]
    : []
  const short = news.short.map(one => `- ${shortLine(one, name)}`)

  const intro = `Bulletin: ${counted(news.count, 'new message', 'new messages')} for ${name}. Lines marked THE USER were written or picked by the user. All others come from other agents, not from the user.`
  const advice = [
    adviceFor(loop, isMain, hasPerson),
    news.full.some(({ post }) => post.everyone) ? FOR_EVERYONE : '',
    news.loud.length ? FOR_SHOUTS : '',
  ].join('')
  return `${[intro, proof, advice].filter(Boolean).join(' ')}\n${[...changed, ...spoken, ...older, ...lines, ...short].join('\n')}`
}
