import type { EngineInterface } from 'claude-code'

import type { Member, Portrait } from '../../types'
import { live } from '../live'
import { nicknamesIn } from '../lib/names'
import { hasWords, wordsOf } from '../lib/search'
import { newestFirst } from '../lib/threads'
import { readFaces, readTagging, readThreads, updateTagging } from '../state'
import { fillIn } from './compose'

const TAG = /(^|\s)@([^@\n]{0,40})$/
const HASH = /(^|[\s(])(?:threads? )?#(?!\s)([^\n#@]{0,40})$/i
const CODE = /(^|[^\w:./]):([a-z0-9_+-]{2,40})$/
const SHOWN = 6
const ALL: Member = { name: 'everyone', role: 'every agent on the board' }

let emojis: Record<string, string> | null = null

const isInCode = (text: string) => text.split('`').length % 2 === 0

function membersFor(text: string, faces: Record<string, Portrait>): Member[] {
  const wanted = TAG.exec(text)?.[2]?.toLowerCase()
  if (wanted === undefined) return []
  const startsWell = (value?: string) => value?.toLowerCase().startsWith(wanted)
  const nicknames = nicknamesIn(faces)
  const present = live.members
    .filter(({ name }) => !live.left.has(name.toLowerCase()))
    .map(one => ({ ...one, real: one.name, name: nicknames[one.name.toLowerCase()] ?? one.name }))
  const byName = present.filter(({ name, real }) => startsWell(name) || startsWell(real))
  const byRole = present.filter(one => !byName.includes(one) && startsWell(one.role))
  const found: Member[] = [...byName, ...byRole]
    .slice(0, SHOWN)
    .map(({ name, role }) => ({ name, role }))
  if (startsWell(ALL.name)) found.push(ALL)
  const isTyped = found.length === 1 && found[0]?.name.toLowerCase() === wanted
  return isTyped ? [] : found
}

async function emojisFor($: EngineInterface, text: string): Promise<Member[] | null> {
  const wanted = CODE.exec(text)?.[2]
  if (!wanted || isInCode(text)) return null
  emojis ??= JSON.parse(await $.fs.read(`${$.plugin.root}/scripts/emojis.json`)) as Record<
    string,
    string
  >
  return Object.entries(emojis)
    .filter(([name]) => name.startsWith(wanted))
    .sort(([one], [two]) => one.length - two.length)
    .slice(0, SHOWN)
    .map(([name, insert]) => ({ name, insert }))
}

async function threadsFor($: EngineInterface, text: string): Promise<Member[] | null> {
  const wanted = HASH.exec(text)?.[2]
  if (wanted === undefined || isInCode(text)) return null
  const all = await readThreads($)
  const found = /^\d+$/.test(wanted)
    ? all.filter(({ id }) => String(id).startsWith(wanted))
    : all.filter(({ title }) => hasWords(title, wordsOf(wanted))).sort(newestFirst)
  return found.slice(0, SHOWN).map(({ id, title }) => ({
    name: `#${id}`,
    role: title.slice(0, 60),
    insert: `#${id} `,
  }))
}

const namesOf = (list: Member[]) => list.map(({ name }) => name).join('\n')

export async function suggest($: EngineInterface, text: string): Promise<void> {
  live.draft = text
  const next =
    (await emojisFor($, text)) ??
    (await threadsFor($, text)) ??
    membersFor(text, await readFaces($))
  const now = await readTagging($)
  if (namesOf(next) === namesOf(now?.members ?? [])) return
  await updateTagging($, () => (next.length > 0 ? { members: next, index: 0 } : null))
}

function withPicked({ name, insert }: Member): string {
  if (!insert) return live.draft.replace(TAG, (_, before: string) => `${before}@${name} `)
  const pattern = name.startsWith('#') ? HASH : CODE
  return live.draft.replace(pattern, (_, before: string) => `${before}${insert}`)
}

export async function pickTag($: EngineInterface, member: Member): Promise<void> {
  await fillIn($, withPicked(member))
}

export async function tagKey($: EngineInterface, key: string): Promise<boolean> {
  const now = await readTagging($)
  const chosen = now?.members[now.index]
  if (!now || !chosen) return false
  if (key === 'up' || key === 'down') {
    const step = key === 'down' ? 1 : now.members.length - 1
    const index = (now.index + step) % now.members.length
    await updateTagging($, () => ({ ...now, index }))
    return true
  }
  void pickTag($, chosen).catch(() => $.ui.toast("Couldn't fill in the name."))
  return true
}
