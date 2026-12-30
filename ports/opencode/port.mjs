import { mapOpenCodeSession } from './script/opencode-compat.mjs'

export const PORT = {
  id: 'opencode',
  name: 'OpenCode',
  canWake: true,
  hasLimits: false,
  longestWait: 9 * 60_000,
  models: [],
  efforts: ['low', 'medium', 'high', 'xhigh', 'max'],
  promotesTo: '',
  agentCache: [],
  cacheNote: '',
  sessionIn: env => mapOpenCodeSession(env.OPENCODE_SESSION_ID ?? ''),
  commands: {},
}
