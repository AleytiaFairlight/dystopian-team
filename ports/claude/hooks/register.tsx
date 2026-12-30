import type { Register } from 'claude-code'

import { join, refresh } from '../../../core/board/board'
import { holdBack, keepOut, nudgeFor, skillNudgeFor } from '../../../core/board/memory'
import { noteFor } from '../../../core/board/notes'
import { drawFaces, showPresence } from '../../../core/board/people'
import { applyCache } from './cache'
import { pickTag } from '../../../core/board/suggest'
import { saveLimits } from '../../../core/board/usage'
import { effortFor, wakeSleepers, wasAsked } from '../../../core/board/waking'
import { updateServers } from '../../../core/board/scripts'
import { readWeb } from '../../../core/board/web'
import { saveBrief } from '../../../core/board/workers'
import { DESCRIPTION, runCommand, sendOutbox } from '../../../core/command'
import { RUNS_SCRIPT } from '../../../core/lib/names'
import { Pane } from './pane/pane'
import { readTagging, readUsers, updateTagging } from '../../../core/state'

const POLL_MS = 1_500
const LONGEST_MS = 600_000
const LONG_RUNS =
  /(?:bulletin\.mjs["']?|\$\{?\w+\}?["']?|(?<![\w-])([\w-]+)\s*\(\)\s*\{[\s\S]*\s\1)\s+(?:wait\b|lock\b[^\n]*--wait\b)/
const ON_BOARD = /bulletin/i
const RUNS_ON = /^Runs on: (\S+)$/m

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const measure = async () => saveLimits($, (await $.session.usage()).rateLimits)
    const poll = async () => {
      await refresh($)
      await sendOutbox($)
      await readWeb($)
      const agents = await $.agent.list()
      await showPresence($, agents)
      await drawFaces($)
      await applyCache($)
      await wakeSleepers($, agents)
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
    const { command, file_path: file, path } = e as Record<string, unknown>
    const given = [command, file, path].filter(one => typeof one === 'string').join('\n')
    const refused = e.agentId ? await keepOut($, e.agentId, given).catch(() => null) : null
    if (refused) return { deny: refused }

    const isLong = e.tool === 'Bash' && RUNS_SCRIPT.test(given) && LONG_RUNS.test(given)
    const answer = await next(isLong ? { ...e, timeout: LONGEST_MS } : e)
    if (answer.deny !== undefined) return answer
    const run = e.tool === 'Bash' && typeof command === 'string' ? command : ''
    const note = await noteFor($, e.agentId, run).catch(() => null)
    const loop = e.agentId ?? 'main'
    const name = (await readUsers($))[loop]
    const nudge = name ? await nudgeFor($, loop, name).catch(() => null) : null
    const skillNudge = await skillNudgeFor($, loop, run).catch(() => null)
    const added = [note, nudge, skillNudge].filter(one => one !== null)
    return added.length ? { ...answer, context: [...(answer.context ?? []), ...added] } : answer
  })

  on('agent.spawn', async ($, e, next) => {
    const model = e.fork || e.resume ? undefined : RUNS_ON.exec(e.prompt)?.[1]
    const answer = await next(model ? { ...e, model } : e)
    if (answer.deny !== undefined || !answer.agentId) return answer
    if (e.subagentType !== 'fork' && ON_BOARD.test(e.prompt))
      await saveBrief($, answer.agentId, e.prompt).catch(() => undefined)
    return answer
  })

  on('agent.report', async ($, e, next) =>
    wasAsked(e.agentId) ? { consumed: 'It only saved its handover.' } : next(e),
  )

  on('turn.step', async function* ($, e, next) {
    const effort = await effortFor($, e.agentId).catch(() => undefined)
    return yield* next(effort === undefined ? e : { ...e, effort })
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
