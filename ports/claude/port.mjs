export const PORT = {
  id: 'claude',
  name: 'Claude',
  canWake: true,
  hasLimits: true,
  longestWait: 9 * 60_000,
  models: ['opus', 'sonnet', 'haiku', 'fable'],
  efforts: ['low', 'medium', 'high', 'xhigh', 'max'],
  promotesTo: 'sonnet',
  agentCache: [
    { id: 'hour', label: '1 hour' },
    { id: 'short', label: '5 minutes' },
  ],
  cacheNote:
    'How long waking a finished agent stays cheap. 1 hour costs a bit more per step and saves most when agents wait for each other. Agents that start from now on use it.',
  sessionIn: env => env.CLAUDE_CODE_SESSION_ID ?? '',
  commands: {},
}
