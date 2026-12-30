import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const SOURCE = join(import.meta.dirname, '..', 'skills')

const made = (skill, root) => ({
  name: `dystopian-team-${skill}`,
  text: readFileSync(join(SOURCE, skill, 'SKILL.md'), 'utf8')
    .replace(`name: ${skill}\n`, `name: dystopian-team-${skill}\n`)
    .replaceAll('${CLAUDE_PLUGIN_ROOT}', () => root),
})

export const skillsFor = root =>
  readdirSync(SOURCE, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(({ name }) => made(name, root.replaceAll('\\', '/')))
