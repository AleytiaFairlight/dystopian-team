import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const SOURCE = join(import.meta.dirname, '..', 'claude', 'skills')

const EVERYWHERE = [
  ['/dystopian-team:start-forum', '/dystopian-team-start-forum'],
  ['dystopian-team:how-to', 'dystopian-team-how-to'],
  ['`AskUserQuestion`', 'the `question` tool'],
  ['`Agent` tool', '`subagent` tool'],
  ['CLAUDE_CODE_SESSION_ID', 'OPENCODE_SESSION_ID'],
  ['--from Claude', '--from OpenCode'],
  ['`Claude`', '`OpenCode`'],
  ['`@Claude`', '`@OpenCode`'],
  ['"Claude"', '"OpenCode"'],
]

const ONLY = {
  'start-forum': [
    [
      'Asks for the team name, theme, task and models first.',
      "Asks for the team name, theme, task and each set's OpenCode agent, model and effort first.",
    ],
    [
      "Still ask for the task and the models, with the saved models as the recommended option. If `areModelsFixed` is true, don't ask for the models: use each member's saved `model` and `effort`.",
      "Still ask for the task and the agents, models and efforts, with each member's saved `agent`, `model` and `effort` as the recommended option. If `areModelsFixed` is true, don't ask for them: use what is saved, and `general` if no `agent` is. A team made in Claude Code has models such as `opus`, which mean nothing here. Check every saved model and effort with the `models` tool, and ask for a replacement if one doesn't exist.",
    ],
    [
      'suggest it when you ask about the models.',
      'suggest it when you ask about the agents, models and efforts.',
    ],
    [
      'Offer the models the `subagent` tool accepts, with the one you recommend first. If they want an exact version, save that, and add `Runs on: <model>` to the brief, on a line of its own.',
      "Look up the choices first with the `models` tool: the exact model IDs (`providerID/modelID`) and the `variants` of each, which are its effort levels. Offer an agent with a model and an effort, such as `general, provider/model#high`, with the one you recommend first, and only what is really there. Leave out image and decision models. If a model has no variants, say that its effort can't be chosen. Save the choice as `agent`, `model` and `effort`, and leave out `effort` when there is none.",
    ],
    ['**Models.** Ask with', '**Agents, models and efforts.** Ask with'],
    ['who does what on which model.', 'who does what on which agent, model and effort.'],
    [
      '{"name": "", "role": "", "model": "", "gender": "", "character": ""}',
      '{"name": "", "role": "", "agent": "general", "model": "providerID/modelID", "effort": "", "gender": "", "character": ""}',
    ],
    [
      'on the model chosen for its set and the `effort` saved for it, if there is one, and start independent ones together.',
      'with its `agent`, and with its model and effort as `model`: `providerID/modelID#effort`, or only `providerID/modelID` without an effort. Never swap the model or drop the effort in silence. If the tool has no `model` parameter, stop and tell the person that their OpenCode is too old for this. Start independent ones together.',
    ],
    [
      'tell it to pass all of this on, and which model to use.',
      'tell it to pass all of this on, and which agent, model and effort to use.',
    ],
    [
      'with their name, role, level, model, effort, gender',
      'with their name, role, level, agent, model, effort, gender',
    ],
    [
      '{"name": "", "role": "", "level": "", "model": "", "effort": "",',
      '{"name": "", "role": "", "level": "", "agent": "general", "model": "providerID/modelID", "effort": "",',
    ],
  ],
  'how-to': [
    ['open it with your Read tool', 'open it with your `read` tool'],
    [
      'with their name, role, level, model, effort, gender',
      'with their name, role, level, agent, model, effort, gender',
    ],
    [
      "on their saved model and effort. If you can't choose that model by its name, add `Runs on: <model>` to the brief, on a line of its own.",
      'on their saved agent, model and effort.',
    ],
  ],
  'forum-teams': [
    [
      'Every member has a `gender`',
      'A member can also have the OpenCode subagent they run on as `agent`, their exact model as `model` and its variant as `effort`. Save all three, so the next run can use them. Every member has a `gender`',
    ],
  ],
}

const swap = (skill, text, [from, to]) => {
  if (!text.includes(from))
    throw new Error(
      `Claude's ${skill} skill no longer says "${from}". Update ports/opencode/skills.mjs.`,
    )
  return text.replaceAll(from, () => to)
}

const made = (skill, root) => {
  const claude = readFileSync(join(SOURCE, skill, 'SKILL.md'), 'utf8')
  const shared = EVERYWHERE.reduce((text, [from, to]) => text.replaceAll(from, () => to), claude)
  const text = ONLY[skill]
    .reduce((now, change) => swap(skill, now, change), shared)
    .replace(`name: ${skill}\n`, `name: dystopian-team-${skill}\n`)
    .replaceAll('${CLAUDE_PLUGIN_ROOT}', () => root)
  const left = /.*(?:CLAUDE_|dystopian-team:|@Claude|AskUserQuestion).*/.exec(text)?.[0]
  if (left) throw new Error(`OpenCode's ${skill} skill still says: ${left}`)
  return { name: `dystopian-team-${skill}`, text }
}

export const skillsFor = root =>
  Object.keys(ONLY).map(skill => made(skill, root.replaceAll('\\', '/')))
