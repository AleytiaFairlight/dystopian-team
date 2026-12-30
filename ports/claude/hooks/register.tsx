import type { Register } from 'claude-code'

import { join, refresh } from '../../../core/board/board'
import { holdBack } from '../../../core/board/memory'
import { passReportOn, sendToLatest } from '../../../core/board/messages'
import { updateServers } from '../../../core/board/scripts'
import { pickTag } from '../../../core/board/suggest'
import { saveLimits } from '../../../core/board/usage'
import { settingsFor, wasAsked } from '../../../core/board/waking'
import { saveBrief } from '../../../core/board/workers'
import { DESCRIPTION, runCommand } from '../../../core/command'
import { POLL_MS, afterTool, beforeTool, pollForAgents, pollForPerson } from '../../../core/events'
import { start } from '../../../core/port'
import { readTagging, updateTagging } from '../../../core/state'
import { PORT } from '../port.mjs'
import { applyCache } from './cache'
import { Pane } from './pane/pane'
import { startByShortName } from './start'

const ON_BOARD = /bulletin/i
const RUNS_ON = /^Runs on: (\S+)$/m

start(PORT, { start: startByShortName })

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const measure = async () => saveLimits($, (await $.session.usage()).rateLimits)
    const poll = async () => {
      await pollForPerson($)
      await applyCache($).catch(() => undefined)
      await pollForAgents($, await $.agent.list())
    }
    await $.command.register({ name: 'bulletin', description: DESCRIPTION })
    await applyCache($).catch(() => undefined)
    await join($).catch(() => undefined)
    void refresh($)
    void updateServers($).catch(() => undefined)
    void measure().catch(() => undefined)
    $.clock.every(POLL_MS, () => void poll().catch(() => undefined))
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await saveLimits($, e.rateLimits).catch(() => undefined)
    return next(e)
  })

  on('command.run', { command: 'bulletin' }, async ($, e) => ({
    text: await runCommand($, e.args),
  }))

  on('tool.call', async ($, e, next) => {
    const { command, file_path: file, path, to } = e as Record<string, unknown>
    const used = {
      agentId: e.agentId,
      command: e.tool === 'Bash' && typeof command === 'string' ? command : '',
      ...(e.tool === 'SendMessage' && typeof to === 'string' && { to }),
    }
    const { refused, timeout } = await beforeTool($, { ...used, reads: [command, file, path] })
    if (refused) return { deny: refused }
    const answer = await next(timeout && e.tool === 'Bash' ? { ...e, timeout } : e)
    if (answer.deny !== undefined) return answer
    const added = await afterTool($, used)
    return added.length ? { ...answer, context: [...(answer.context ?? []), ...added] } : answer
  })

  on('agent.spawn', async ($, e, next) => {
    const model = e.fork || e.resume ? undefined : RUNS_ON.exec(e.prompt)?.[1]
    const answer = await next(model ? { ...e, model } : e)
    if (answer.deny !== undefined || !answer.agentId) return answer
    if (!e.resume && e.subagentType !== 'fork' && ON_BOARD.test(e.prompt))
      await saveBrief($, answer.agentId, e.prompt).catch(() => undefined)
    return answer
  })

  on('session.send', ($, e, next) => sendToLatest($, e, to => next({ ...e, to })))

  on('agent.report', async ($, e, next) =>
    wasAsked(e.agentId)
      ? { consumed: 'It only saved its handover.' }
      : passReportOn($, e, await next(e)),
  )

  on('turn.step', async function* ($, e, next) {
    const settings = await settingsFor($, e.agentId).catch(() => ({}))
    return yield* next({ ...e, ...settings })
  })

  on('classic.SubagentStop', async ($, e, next) => {
    const answer = await next(e)
    if (answer.block || answer.preventContinuation || e.stop_hook_active) return answer
    const block = await holdBack($, e.agent_id).catch(() => null)
    return block ? { ...answer, block } : answer
  })

  on('ui.key', { requestId: 'bulletin', key: /^(tab|return|up|down)$/ }, async ($, e, next) => {
    const now = await readTagging($)
    const chosen = now?.members[now.index]
    if (!now || !chosen || e.shift || e.ctrl) return next(e)
    if (e.key === 'up' || e.key === 'down') {
      const step = e.key === 'down' ? 1 : now.members.length - 1
      const index = (now.index + step) % now.members.length
      await updateTagging($, () => ({ ...now, index }))
      return {}
    }
    void pickTag($, chosen).catch(() => $.ui.toast("Couldn't fill in the name."))
    return {}
  })

  on('ui.render', { component: 'Pane', requestId: 'bulletin' }, async ($, e) => Pane($, e))
}
