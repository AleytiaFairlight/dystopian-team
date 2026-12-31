import type { AgentInfo, EngineInterface } from 'claude-code'

import { refresh } from './board/board'
import { keepOut, nudgeFor, skillNudgeFor } from './board/memory'
import { sentNote } from './board/messages'
import { noteFor } from './board/notes'
import { passOn } from './board/posts'
import { drawFaces, isInCharge, showPresence } from './board/people'
import { wakeSleepers } from './board/waking'
import { readWeb } from './board/web'
import { sendOutbox } from './command'
import { RUNS_SCRIPT } from './lib/names'
import { live } from './live'
import { readUsers } from './state'

const LONGEST_MS = 600_000
const SETTINGS =
  /forum-teams["']?\/?["']?\.settings|\.settings["']?\/["']?coordinator|(?=[\s\S]*\bcoordinator-text\b)[\s\S]*--(?:from|key)\b/
const IS_THEIRS =
  'Only the user changes how their teams are run, on the settings page: /bulletin settings. To read it, run teams.mjs list.'
const BRIEF_CHANGE = /(?:bulletin\.mjs["']?|\$\{?\w+\}?["']?)\s+brief\b[^\n;|&]*\s--text\b/
const NOT_THEIR_BRIEF =
  'Only the coordinator and the user change the brief. Tag the coordinator and say what should be in it.'
const LONG_RUNS =
  /(?:bulletin\.mjs["']?|\$\{?\w+\}?["']?|(?<![\w-])([\w-]+)\s*\(\)\s*\{[\s\S]*\s\1)\s+(?:wait\b|lock\b[^\n]*--wait\b)/

export const POLL_MS = 1_500

type Used = { agentId?: string | undefined; command: string; to?: string | undefined }

export async function beforeTool(
  $: EngineInterface,
  { agentId, command, reads }: Used & { reads: unknown[] },
): Promise<{ refused?: string; timeout?: number }> {
  const given = reads.filter(one => typeof one === 'string').join('\n')
  if (SETTINGS.test(given)) return { refused: IS_THEIRS }
  if (BRIEF_CHANGE.test(command) && !(await isInCharge($, agentId, command)))
    return { refused: NOT_THEIR_BRIEF }
  const refused = agentId ? await keepOut($, agentId, given).catch(() => null) : null
  if (refused) return { refused }
  return RUNS_SCRIPT.test(command) && LONG_RUNS.test(command) ? { timeout: LONGEST_MS } : {}
}

export async function afterTool(
  $: EngineInterface,
  { agentId, command, to }: Used,
): Promise<string[]> {
  const note = await noteFor($, agentId, command).catch(() => null)
  const loop = agentId ?? 'main'
  const name = (await readUsers($))[loop]
  const nudge = name ? await nudgeFor($, loop, name).catch(() => null) : null
  const skillNudge = await skillNudgeFor($, loop, command).catch(() => null)
  const sent = to ? sentNote({ to, agentId }) : null
  return [sent, note, nudge, skillNudge].filter(one => one !== null)
}

export function leadStarts(): void {
  live.isWorking = true
}

export async function leadStops($: EngineInterface): Promise<void> {
  live.isWorking = false
  await passOn($)
}

export async function pollForPerson($: EngineInterface): Promise<void> {
  await refresh($)
  await sendOutbox($)
  await readWeb($)
}

export async function pollForAgents(
  $: EngineInterface,
  agents: readonly AgentInfo[],
): Promise<void> {
  await refresh($)
  await showPresence($, agents)
  await drawFaces($)
  await wakeSleepers($, agents)
}
