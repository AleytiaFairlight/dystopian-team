import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const SOURCE = join(import.meta.dirname, '..', '..', 'skills')
const SKILLS = ['start-forum', 'how-to', 'forum-teams']

const NAMES = [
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

const made = (skill, root) => {
  const usual = readFileSync(join(SOURCE, skill, 'SKILL.md'), 'utf8')
  const text = NAMES.reduce((now, [from, to]) => now.replaceAll(from, () => to), usual)
    .replace(`name: ${skill}\n`, `name: dystopian-team-${skill}\n`)
    .replaceAll('${CLAUDE_PLUGIN_ROOT}', () => root)
  return { name: `dystopian-team-${skill}`, text }
}

export const skillsFor = root => SKILLS.map(skill => made(skill, root.replaceAll('\\', '/')))
