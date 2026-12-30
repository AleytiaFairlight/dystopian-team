import type { EngineInterface } from 'claude-code'

import type { Worker } from '../../types'
import { readUsers, readWorkers } from '../state'
import { hasStarted } from './waking'

type Message = { to: string; agentId?: string | undefined }

const passedOn = new Map<string, string>()

const keyOf = ({ to, agentId }: Message) => `${agentId ?? 'main'} ${to}`

function latestOf(workers: Record<string, Worker>, id: string): string {
  const next = workers[id]?.replacedBy
  return next ? latestOf(workers, next) : id
}

export async function sendToLatest<Answer extends { isDelivered: boolean }>(
  $: EngineInterface,
  message: Message,
  send: (to: string) => Promise<Answer>,
): Promise<Answer> {
  const { to, agentId } = message
  passedOn.delete(keyOf(message))
  await hasStarted($)
  const latest = latestOf(await readWorkers($), to)
  if (latest === to || latest === agentId) return send(to)
  const name = (await readUsers($))[latest] ?? 'This agent'
  const answer = await send(latest).catch(() => null)
  if (!answer?.isDelivered) return send(to)
  passedOn.set(
    keyOf(message),
    `${name} started again as a new agent, so your message went to the new one. Its id is ${latest}, use that from now on.`,
  )
  return answer
}

export const sentNote = (message: Message) => passedOn.get(keyOf(message)) ?? null
