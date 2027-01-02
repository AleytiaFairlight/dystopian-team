import type { EngineInterface } from 'claude-code'

import { readCache, updateCache } from '../../../core/state'
import { boardsFolder } from '../../../core/board/files'

const KEEP = { hour: '1h', short: '5m' }

let applied = ''

async function chosen($: EngineInterface, path: string): Promise<keyof typeof KEEP> {
  if (!(await $.fs.exists(path))) return 'hour'
  const { agentCache } = JSON.parse(await $.fs.read(path)) as { agentCache?: string }
  return agentCache === 'short' ? 'short' : 'hour'
}

async function isUsersOwn($: EngineInterface): Promise<boolean> {
  if (await $.env.get('FORCE_PROMPT_CACHING_5M')) return true
  const now = await $.env.get('CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL')
  if (now && now !== (await readCache($))) return true
  const settings = (await $.settings.read()) as Record<string, unknown>
  return settings.subagentPromptCacheTtl !== undefined
}

export async function applyCache($: EngineInterface): Promise<void> {
  const folder = await boardsFolder($)
  const path = `${folder}/person.json`
  const stamp = (await $.fs.exists(path)) ? String((await $.fs.stat(path)).mtimeMs) : 'none'
  if (stamp === applied) return
  applied = stamp

  const isCacheFixed = await isUsersOwn($)
  await $.fs.write(`${folder}/port.json`, JSON.stringify({ isCacheFixed }))
  if (isCacheFixed) return
  const value = KEEP[await chosen($, path).catch(() => 'hour' as const)]
  await updateCache($, () => value)
  await $.env.set('CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL', value)
}
