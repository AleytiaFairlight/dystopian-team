import type { EngineInterface } from 'claude-code'

import type { Held, Thread, Writing } from '../../types'
import { withRealNames } from '../../scripts/nicknames.mjs'
import { live } from '../live'
import {
  PERSON,
  PLACE_FOR_USER,
  isForAll,
  isNamed,
  nicknamesIn,
  same,
  withoutCode,
} from '../lib/names'
import { messagesOf } from '../lib/threads'
import {
  readCategories,
  readFaces,
  readSection,
  readThreads,
  readUsers,
  updateHeld,
  updateOpened,
  updatePicking,
  updateReadCounts,
} from '../state'
import { refresh } from './board'
import { closeComposer } from './compose'
import { coordinators, drawFaces } from './people'
import { readSeen } from './seen'
import { asPerson, newTypedKey, outcomeOf, reasonIn, runBulletin } from './scripts'
import type { Failure, Outcome } from './scripts'
import { wakeOne } from './waking'

const LONGEST_CONSENT = 4000

export type MemeGiven = { id: string; captions?: string[] }
export type NewCategory = {
  name: string
  about?: string | undefined
  parent?: string | undefined
}
export type Profile = {
  name?: string
  avatar?: object
  hasCrown?: boolean
  hidesTeams?: boolean
  agentCache?: string
  style?: string
}
export type FileGiven = { id: string; name: string }

export type Share = {
  team: string
  files?: FileGiven[]
  posted?: FileGiven[]
  drop?: string
}
export type Change = {
  thread: number
  post: number
  version?: number
  text?: string
  title?: string
}
type Extra = {
  meme?: MemeGiven | undefined
  files?: FileGiven[] | undefined
  category?: NewCategory | undefined
}
type Posted = { thread: Thread; post: number }

const memeArgs = (meme?: MemeGiven): string[] =>
  meme ? [`--meme=${meme.id}`, ...(meme.captions ?? []).map(one => `--caption=${one}`)] : []

const fileArgs = (files: FileGiven[] = []): string[] =>
  files.map(({ id, name }) => `--upload=${id}/${name}`)

async function realNames($: EngineInterface, text: string): Promise<string> {
  const members = live.members.map(({ name }) => name)
  return withRealNames(text, nicknamesIn(await readFaces($)), members)
}

async function submitTyped($: EngineInterface, text: string, typedText: string): Promise<void> {
  const consent = `The user wrote or picked this in the bulletin: ${typedText}`.slice(
    0,
    LONGEST_CONSENT,
  )
  await $.prompt.submit({ text, consent })
}

async function takeHeld($: EngineInterface): Promise<Held[]> {
  let taken: Held[] = []
  await updateHeld($, now => {
    taken = now
    return []
  })
  return taken
}

export async function passOn($: EngineInterface): Promise<void> {
  const held = await takeHeld($)
  if (held.length === 0) return
  const name = (await readUsers($)).main
  const noted = name ? ((await readSeen($, name))?.notes ?? 0) : 0
  const missed = held.filter(({ line }) => line > noted)
  if (missed.length === 0) return
  const all = (one: 'text' | 'typed') => missed.map(post => post[one]).join('\n\n')
  await submitTyped($, all('text'), all('typed'))
}

type Meant = { gone: string[]; others: string[]; isMine: boolean; last?: string | undefined }

function reasonToWake(text: string, { gone, others, isMine, last }: Meant): string {
  if (isForAll(text)) {
    const finished =
      gone.length > 0
        ? ` These have finished, so pass it on to the ones it affects: ${gone.join(', ')}.`
        : ''
    return `The user tagged @everyone. Agents that are running are told by themselves.${finished} Take it into account yourself, and answer in the thread if it concerns you.`
  }
  if (gone.length > 0) {
    return `${gone.join(', ')} was pinged but is no longer running, so pass it on or answer for them.`
  }
  if (isMine) return 'You were pinged by name. Answer in the thread.'
  if (others.length > 0) {
    return `They are talking to ${others.join(', ')}, who will hear it without you. Take it into account in how you run the group, but don't answer for them, and say nothing about it unless you are needed.`
  }
  const before = last ? `The post before it is by ${last}. ` : ''
  return `Nobody is tagged in it. ${before}Work out from the thread who it is for. If that is you, or nobody in particular, answer there. If it is for an agent that has finished, tag them there, because they don't hear it otherwise.`
}

async function wakeAll($: EngineInterface, names: string[], thread: Thread): Promise<string[]> {
  const reason = `The user tagged you in bulletin thread ${thread.id}, "${thread.title}".`
  const woken: string[] = []
  for (const name of names) if (await wakeOne($, name, reason)) woken.push(name)
  if (woken.length > 0) $.ui.toast(`Woke up ${woken.join(', ')}.`)
  return woken
}

export async function wakeIfNeeded(
  $: EngineInterface,
  thread: Thread,
  typedText: string,
  did: string,
): Promise<void> {
  const text = await realNames($, typedText)
  const users = await readUsers($)
  const running = new Set(
    (await $.agent.list())
      .filter(agent => agent.status === 'running')
      .map(agent => agent.id as string),
  )
  const agents = Object.entries(users).filter(([loop]) => loop !== 'main')
  const names = [...new Map(agents.map(([, name]) => [name.toLowerCase(), name] as const)).values()]
  const isRunning = (name: string) =>
    agents.some(([loop, other]) => same(other, name) && running.has(loop))
  const hasLeft = (name: string) => live.left.has(name.toLowerCase())
  const isAll = isForAll(text)
  const spoken = withoutCode(text)
  const finished = names.filter(name => !isRunning(name))
  const tagged = finished.filter(name => isNamed(spoken, name))
  const mine = await coordinators($)
  const asleep = tagged.filter(name => !hasLeft(name) && !mine.some(one => same(one, name)))
  const woken = await wakeAll($, asleep, thread)
  const gone = (isAll ? finished.filter(name => !hasLeft(name)) : tagged).filter(
    name => !woken.includes(name),
  )
  const meant = {
    gone,
    others: names.filter(name => isNamed(spoken, name) && !mine.some(one => same(one, name))),
    isMine: mine.some(name => isNamed(spoken, name)),
    last: messagesOf(thread).findLast(({ from }) => from !== PERSON)?.from,
  }
  const said = text || 'a meme or a file, without words'
  const what = `The user ${did} bulletin thread ${thread.id}, "${thread.title}": ${said}`
  const post = { line: live.lines, text: `${what}\n${reasonToWake(text, meant)}`, typed: said }
  if (isAll || gone.length > 0) return submitTyped($, post.text, post.typed)
  await updateHeld($, now => [...now, post])
  if (!live.isWorking) await passOn($)
}

export async function saveReply(
  $: EngineInterface,
  id: number,
  text: string,
  { meme, files }: Pick<Extra, 'meme' | 'files'> = {},
): Promise<Posted | Failure> {
  const findThread = async () => (await readThreads($)).find(one => one.id === id)
  const thread = await findThread()
  if (!thread) return { error: `There is no thread ${id}.` }
  const key = await newTypedKey($)
  const person = await asPerson($, key)
  const result = await runBulletin($, [
    'reply',
    String(thread.id),
    ...person,
    ...memeArgs(meme),
    ...fileArgs(files),
    `--text=${await realNames($, text)}`,
  ])
  if (result.exitCode !== 0) {
    return { error: `Your reply wasn't saved: ${reasonIn(result, 120)}` }
  }
  await refresh($)
  const posts = messagesOf((await findThread()) ?? thread)
  await updateReadCounts($, counts => ({ ...counts, [thread.at]: posts.length }))
  return { thread, post: posts.findIndex(post => post.key === key) + 1 }
}

export async function replyAsPerson(
  $: EngineInterface,
  id: number,
  text: string,
  meme?: MemeGiven,
): Promise<void> {
  const answer = await saveReply($, id, text, { meme })
  if ('error' in answer) return void $.ui.toast(answer.error)
  await closeComposer($)
  await wakeIfNeeded($, answer.thread, text, 'replied in')
}

export async function saveShout($: EngineInterface, typedText: string): Promise<string | null> {
  const text = await realNames($, typedText)
  const person = await asPerson($, await newTypedKey($))
  const result = await runBulletin($, ['shout', ...person, `--text=${text}`])
  if (result.exitCode !== 0) return `Your shout wasn't saved: ${reasonIn(result, 160)}`
  await refresh($)
  await submitTyped(
    $,
    `The user wrote in the shoutbox of the bulletin, to everyone: ${text}\nAgents that are running are told by themselves. Take it into account in how you run the group from now on, and pass it on to anyone it affects who is no longer running. Don't answer or repeat it unless it asks for an answer.`,
    text,
  )
  return null
}

export async function shoutAsPerson($: EngineInterface, text: string): Promise<void> {
  const error = await saveShout($, text)
  if (error) $.ui.toast(error)
}

export async function saveReaction(
  $: EngineInterface,
  id: number,
  post: number,
  emoji: string,
): Promise<string | null> {
  const place = [String(id), String(post)]
  const args = ['react', ...place, ...(await asPerson($)), `--emoji=${emoji}`]
  const result = await runBulletin($, args)
  await refresh($)
  if (result.exitCode === 0) return null
  return `Your reaction wasn't saved: ${reasonIn(result, 120)}`
}

export async function reactAsPerson(
  $: EngineInterface,
  id: number,
  post: number,
  emoji: string,
): Promise<void> {
  const error = await saveReaction($, id, post, emoji)
  if (error) $.ui.toast(error)
  await updatePicking($, () => null)
}

export async function saveEdit($: EngineInterface, change: Change): Promise<Outcome> {
  const { thread, post, version, text, title } = change
  const person = await asPerson($, await newTypedKey($))
  const result = await runBulletin($, [
    'edit',
    String(thread),
    String(post),
    ...person,
    ...(version ? [`--version=${version}`] : []),
    ...(text ? [`--text=${await realNames($, text)}`] : []),
    ...(title ? [`--title=${title}`] : []),
  ])
  await refresh($)
  return outcomeOf(result, 300)
}

export async function savePin(
  $: EngineInterface,
  thread: number,
  post: number,
  isOn: boolean,
): Promise<Outcome> {
  const args = [isOn ? 'pin' : 'unpin', String(thread), String(post), ...(await asPerson($))]
  const result = await runBulletin($, args)
  await refresh($)
  return outcomeOf(result, 400)
}

export async function saveProfile($: EngineInterface, profile: Profile): Promise<Outcome> {
  const args = ['profile', ...(await asPerson($)), `--profile=${JSON.stringify(profile)}`]
  const result = await runBulletin($, args)
  await drawFaces($)
  return outcomeOf(result, 200)
}

export async function saveCoordinator($: EngineInterface, text: string): Promise<Outcome> {
  const args = ['coordinator-text', ...(await asPerson($))]
  return outcomeOf(await runBulletin($, args, JSON.stringify({ text })), 200)
}

export async function saveBrief(
  $: EngineInterface,
  { text, version }: { text: string; version: number },
): Promise<Outcome> {
  const person = await asPerson($, await newTypedKey($))
  const args = ['brief', ...person, `--version=${version}`, '--text=-']
  const result = await runBulletin($, args, await realNames($, text))
  await refresh($)
  return outcomeOf(result, 300)
}

export async function saveFollow(
  $: EngineInterface,
  { thread, isOn }: { thread: number; isOn: boolean },
): Promise<Outcome> {
  const args = ['follow', String(thread), ...(await asPerson($)), ...(isOn ? [] : ['--off'])]
  const result = await runBulletin($, args)
  await refresh($)
  return outcomeOf(result, 200)
}

export async function saveShare($: EngineInterface, share: Share): Promise<Outcome> {
  const { team, files = [], posted = [], drop } = share
  const person = [...(await asPerson($)), `--team=${team}`]
  const kept = posted.map(({ id, name }) => `--posted=${id}/${name}`)
  const args =
    drop === undefined
      ? ['file-save', ...person, ...fileArgs(files), ...kept]
      : ['file-drop', ...person, '--', drop]
  return outcomeOf(await runBulletin($, args), 300, 'Nothing was changed.')
}

export async function savePhone($: EngineInterface, isOn: boolean): Promise<Outcome> {
  const args = ['phone', ...(await asPerson($)), ...(isOn ? [] : ['--off'])]
  return outcomeOf(await runBulletin($, args), 200)
}

export async function savePermit(
  $: EngineInterface,
  name: string,
  isAllowed: boolean,
): Promise<Outcome> {
  const off = isAllowed ? [] : ['--off']
  const args = ['permit', ...(await asPerson($)), ...off, '--', ...(name ? [name] : [])]
  const result = await runBulletin($, args)
  await refresh($)
  return outcomeOf(result, 200)
}

async function makeCategory(
  $: EngineInterface,
  { name, about, parent }: NewCategory,
): Promise<{ name: string } | Failure> {
  const wanted = name.trim().slice(0, 40)
  if (!wanted) return { error: 'The new category needs a name.' }
  const known = (await readCategories($)).find(one => same(one.name, wanted))
  if (known) return { name: known.name }
  const result = await runBulletin($, [
    'category',
    ...(await asPerson($)),
    `--about=${about?.trim() || 'Added by the user'}`,
    ...(parent ? [`--in=${parent}`] : []),
    '--',
    wanted,
  ])
  if (result.exitCode === 0) return { name: wanted }
  return { error: `The category wasn't created: ${reasonIn(result, 160)}` }
}

export async function saveCategory($: EngineInterface, category: NewCategory): Promise<Outcome> {
  const wanted = category.name.trim()
  const known = (await readCategories($)).find(one => same(one.name, wanted))
  if (known) return { error: `There is already a category called ${known.name}.` }
  const made = await makeCategory($, category)
  await refresh($)
  return 'error' in made ? made : { text: `Created the category ${made.name}.` }
}

export async function dropCategory($: EngineInterface, name: string, to: string): Promise<Outcome> {
  const args = ['category-drop', ...(await asPerson($)), `--section=${to}`, '--', name]
  const result = await runBulletin($, args)
  await refresh($)
  return outcomeOf(result, 200)
}

export async function dropAsPerson($: EngineInterface, name: string, to: string): Promise<void> {
  const saved = await dropCategory($, name, to)
  $.ui.toast('error' in saved ? saved.error : saved.text)
}

export async function saveName($: EngineInterface, name: string): Promise<Outcome> {
  const args = ['rename', ...(await asPerson($)), `--title=${name}`]
  const result = await runBulletin($, args)
  await refresh($)
  return outcomeOf(result, 200)
}

export async function saveOrder($: EngineInterface, names: string[]): Promise<Outcome> {
  const result = await runBulletin($, ['order', ...(await asPerson($)), '--', ...names])
  await refresh($)
  return outcomeOf(result, 200)
}

export async function saveMove($: EngineInterface, id: number, section: string): Promise<Outcome> {
  const args = ['move', String(id), ...(await asPerson($)), `--section=${section}`]
  const result = await runBulletin($, args)
  await refresh($)
  return outcomeOf(result, 200)
}

export async function moveAsPerson($: EngineInterface, id: number, section: string): Promise<void> {
  const saved = await saveMove($, id, section)
  if ('error' in saved) $.ui.toast(saved.error)
}

export async function saveThread(
  $: EngineInterface,
  section: string,
  title: string,
  text: string,
  { meme, files, category }: Extra = {},
): Promise<Posted | Failure> {
  if (!title || (!text && !meme && !files?.length))
    return { error: 'A thread needs a title and a message.' }
  const chosen = category ? await makeCategory($, category) : { name: section }
  if ('error' in chosen) return chosen
  const key = await newTypedKey($)
  const person = await asPerson($, key)
  const result = await runBulletin($, [
    'new',
    ...person,
    ...memeArgs(meme),
    ...fileArgs(files),
    `--section=${chosen.name}`,
    `--title=${title}`,
    `--text=${await realNames($, text)}`,
  ])
  if (result.exitCode !== 0) {
    return { error: `Your thread wasn't saved: ${reasonIn(result, 120)}` }
  }
  await refresh($)
  const thread = (await readThreads($)).find(one => one.key === key)
  if (!thread) return { error: "Your thread was saved, but I couldn't open it." }
  await updateReadCounts($, now => ({ ...now, [thread.at]: 1 }))
  return { thread, post: 1 }
}

export async function startAsPerson(
  $: EngineInterface,
  title: string,
  text: string,
  { section, isNew, parent, meme }: Writing = {},
): Promise<void> {
  const place = section ?? (await readSection($)) ?? PLACE_FOR_USER
  const category = isNew ? { name: place, parent } : undefined
  const answer = await saveThread($, place, title, text, { meme, category })
  if ('error' in answer) return void $.ui.toast(answer.error)
  await closeComposer($)
  await updateOpened($, () => answer.thread.id)
  await wakeIfNeeded($, answer.thread, text, 'started')
}
