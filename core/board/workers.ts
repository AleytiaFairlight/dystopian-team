import type { AgentInfo, EngineInterface } from 'claude-code'

import { live } from '../live'
import { same } from '../lib/names'
import { cut } from '../lib/text'
import { readUsers, readWorkers, updateWorkers } from '../state'
import type { Worker } from '../../types'
import { boardsFolder } from './files'

const BUSY = ['pending', 'running', 'waiting']
const SETTLE_MS = 30_000
const REPORT_LENGTH = 3000
const KEEPS_MS = { '1h': 60 * 60_000, '5m': 5 * 60_000 }

export const isBusy = ({ status }: { status: string }) => BUSY.includes(status)

const factsOf = (agent: AgentInfo): Worker => ({
  type: agent.type,
  ...(agent.name && { address: agent.name }),
  ...(agent.model && { model: agent.model }),
  ...(agent.effort !== undefined && { effort: agent.effort as Worker['effort'] }),
  cwd: agent.cwd,
  isDone: !isBusy(agent),
  tokens: agent.tokenCount,
  ...(agent.lastRequest && {
    lastAt: agent.lastRequest.at,
    keepsMs: KEEPS_MS[agent.lastRequest.cacheTtl ?? '5m'],
  }),
})

async function freeLocks($: EngineInterface, name: string): Promise<void> {
  const folder = `${await boardsFolder($)}/locks/${live.board}`
  if (!(await $.fs.exists(folder))) return
  for (const { name: file } of await $.fs.list(folder)) {
    if (!file.endsWith('.json')) continue
    const { by } = JSON.parse(await $.fs.read(`${folder}/${file}`)) as { by: string }
    if (same(by, name)) await $.fs.remove(`${folder}/${file}`)
  }
}

export async function saveBrief($: EngineInterface, agentId: string, brief: string) {
  const startedAt = Date.now()
  await updateWorkers($, now => ({ ...now, [agentId]: { ...now[agentId], brief, startedAt } }))
}

export async function saveReport($: EngineInterface, agentId: string, text: string) {
  const report = cut(text, REPORT_LENGTH)
  await updateWorkers($, now =>
    now[agentId]?.brief ? { ...now, [agentId]: { ...now[agentId], report } } : now,
  )
}

export async function trackWorkers($: EngineInterface, agents: readonly AgentInfo[]) {
  const users = await readUsers($)
  const known = await readWorkers($)
  const here = new Set(agents.map(({ id }) => id as string))
  const lost = Object.entries(known).filter(
    ([id, { isDone, startedAt = 0 }]) =>
      isDone === false && !here.has(id) && Date.now() - startedAt > SETTLE_MS,
  )
  if (lost.length) {
    const gone = lost.map(([id, worker]) => [id, { ...worker, isDone: true }])
    await updateWorkers($, now => ({ ...now, ...Object.fromEntries(gone) }))
  }
  for (const agent of agents) {
    const name = users[agent.id]
    const before = known[agent.id]
    const isDone = !isBusy(agent)
    if (!name || before?.isDone === isDone) continue
    const isBack = before?.isDone === true
    await updateWorkers($, now => ({
      ...now,
      [agent.id]: {
        ...now[agent.id],
        ...factsOf(agent),
        ...(isBack && { startedAt: Date.now(), askedAt: undefined }),
      },
    }))
    if (isDone) await freeLocks($, name).catch(() => undefined)
  }
}
