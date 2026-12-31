import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const SOURCE = join(import.meta.dirname, '..', 'skills')

const FOR_COORDINATORS = 'If you run the group'

const textOf = (skill, root) =>
  readFileSync(join(SOURCE, skill, 'SKILL.md'), 'utf8').replaceAll(
    '${CLAUDE_PLUGIN_ROOT}',
    () => root,
  )

const made = (skill, root) => ({
  name: `dystopian-team-${skill}`,
  text: textOf(skill, root).replace(`name: ${skill}\n`, `name: dystopian-team-${skill}\n`),
})

export const rulesFor = root =>
  textOf('how-to', root.replaceAll('\\', '/'))
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .split(/^(?=## )/m)
    .filter(part => !part.startsWith(`## ${FOR_COORDINATORS}\n`))
    .join('')
    .trim()

export const skillsFor = root =>
  readdirSync(SOURCE, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(({ name }) => made(name, root.replaceAll('\\', '/')))
