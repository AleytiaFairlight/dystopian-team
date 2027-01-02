export const PORT = {
  id: 'claude',
  name: 'Claude',
  canWake: true,
  hasLimits: true,
  longestWait: 9 * 60_000,
  models: ['opus', 'sonnet', 'haiku', 'fable'],
  words: { ask: '`AskUserQuestion`', start: 'the `Agent` tool' },
  modelHelp:
    'Offer the models the `Agent` tool accepts, with the one you recommend first. If the person wants an exact version, save that, and add `Runs on: <model>` to their first message, on a line of its own.',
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
  teamCommands: {},
}
