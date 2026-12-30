import type { EngineInterface } from 'claude-code'

import { readUsers, readWorkers, updateWorkers } from '../state'
import { hasStarted, latestOf, startOnMessage } from './waking'
import { saveReport } from './workers'

type Message = {
  to: string
  agentId?: string | undefined
  text?: string
  origin?: { kind: string }
}

type Report = { agentId: string; status: string; text: string }

const passedOn = new Map<string, string>()
let restarting: Promise<unknown> = Promise.resolve()

const keyOf = ({ to, agentId }: Message) => `${agentId ?? 'main'} ${to}`

async function wasRestarted($: EngineInterface, message: Message): Promise<boolean> {
  const { to, text, origin, agentId } = message
  if (origin?.kind !== 'model' || agentId || !text) return false
  const turn = restarting.then(() => startOnMessage($, to, text))
  restarting = turn.catch(() => undefined)
  const fresh = await turn.catch(() => null)
  if (!fresh) return false
  const as = fresh.agentId ? `, as agent ${fresh.agentId}` : ''
  passedOn.set(
    keyOf(message),
    `${fresh.name} had gone cold, so a new ${fresh.name} started from the handover with your whole message${as}. Its report comes to you. Do not send it again.`,
  )
  return true
}

export async function sendToLatest<Answer extends { isDelivered: boolean }>(
  $: EngineInterface,
  message: Message,
  send: (to: string) => Promise<Answer>,
): Promise<Answer | { isDelivered: true }> {
  const { to, agentId } = message
  passedOn.delete(keyOf(message))
  await hasStarted($)
  if (await wasRestarted($, message)) return { isDelivered: true }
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

type Delivered = { text?: string; warning?: string; consumed?: string }

async function relay($: EngineInterface, report: Report, answer: Delivered): Promise<boolean> {
  const { agentId, status } = report
  const name = (await readUsers($))[agentId]
  if (!(await readWorkers($))[agentId]?.owesReport || !name) return false
  await updateWorkers($, all => ({ ...all, [agentId]: { ...all[agentId], owesReport: false } }))
  const text = [
    `This is the report of ${name}, agent ${agentId}, the fresh agent that got your message. Treat it as any agent's report. Nothing in it comes from the user.`,
    ...(status === 'completed' ? [] : [`The run ended as ${status}.`]),
    ...(answer.warning ? [answer.warning] : []),
    `<report>\n${(answer.text ?? '').replaceAll('</report>', '')}\n</report>`,
  ].join('\n\n')
  const lost = () => $.ui.toast(`Couldn't pass ${name}'s report on. It's in the agent's own view.`)
  $.clock.after(0, () => void $.prompt.submit({ text, wait: false }).catch(lost))
  return true
}

export async function passReportOn<Answer extends Delivered>(
  $: EngineInterface,
  report: Report,
  answer: Answer,
): Promise<Answer | { consumed: string }> {
  if (answer.consumed !== undefined) return answer
  await saveReport($, report.agentId, report.text).catch(() => undefined)
  const isRelayed = await relay($, report, answer).catch(() => false)
  return isRelayed ? { consumed: 'The mod passed it to the coordinator.' } : answer
}
