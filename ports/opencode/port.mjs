import { boardIdFor } from '../../scripts/ids.mjs'

export const PORT = {
  id: 'opencode',
  name: 'OpenCode',
  canWake: true,
  hasLimits: false,
  longestWait: 9 * 60_000,
  models: [],
  words: { ask: 'the `question` tool', start: 'the `subagent` tool' },
  modelHelp: [
    'Ask which agent, model and effort, one question per set of agents. Look them up first with `tools.opencode.models` in `execute`, which gives the exact ids (`providerID/modelID`) and their `variants`, the effort levels.',
    'Offer only what is there, such as `general, provider/model#high`, with the one you recommend first, and no image or decision models.',
    'Save `agent`, `model` and `effort` for every member, leaving `effort` out if the model has no variants.',
    "A saved model from another tool, such as `opus`, doesn't exist here: check each one there and ask for another, also when `areModelsFixed` is true.",
    'Start a member with their `agent` and `model: providerID/modelID#effort`. Never swap a model or drop an effort without saying so. If the tool has no `model` parameter, their OpenCode is too old: stop and say so.',
    "`Runs on:` lines do nothing here, don't write them.",
  ].join(' '),
  efforts: ['low', 'medium', 'high', 'xhigh', 'max'],
  promotesTo: '',
  agentCache: [],
  cacheNote: '',
  sessionIn: env => boardIdFor('opencode', env.OPENCODE_SESSION_ID ?? ''),
  titleOf: () => undefined,
  continues: () => false,
  commands: {},
  teamCommands: {},
}
