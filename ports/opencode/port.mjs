import { boardIdFor } from '../../scripts/ids.mjs'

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
  sessionIn: env => boardIdFor('opencode', env.OPENCODE_SESSION_ID ?? ''),
  titleOf: () => undefined,
  continues: () => false,
  commands: {},
}
