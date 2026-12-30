#!/usr/bin/env node
// Install the OpenCode port of Dystopian Team into OpenCode's global skills folder.
//
//   node ports/opencode/index/install.mjs                 install or refresh the port
//   node ports/opencode/index/install.mjs --dest <dir>    use another skills folder (for tests or a custom setup)
//
// The staged folder is self-contained: OpenCode's scripts need the plugin version next to them, so the staged copy
// carries .claude-plugin/plugin.json and LICENSE. Existing forum data in ~/.claude/bulletins and ~/.claude/forum-teams
// is never touched.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const port = resolve(here, '..')
const repo = resolve(here, '../../..')
const folder = 'dystopian-team-bundled'
const token = '{{DYSTOPIAN_TEAM_ROOT}}'
const marker = 'dystopian-team-opencode-command'

const args = process.argv.slice(2)
const destFlag = args.indexOf('--dest')
const destArg = destFlag >= 0 ? args[destFlag + 1] : undefined
if (destFlag >= 0 && !destArg) {
  console.error('--dest needs a directory')
  process.exit(1)
}

function opencodeConfigDir() {
  if (process.env.OPENCODE_CONFIG_DIR) return process.env.OPENCODE_CONFIG_DIR
  const base = process.env.XDG_CONFIG_HOME || join(homedir(), '.config')
  return join(base, 'opencode')
}

const skillsDir = destArg ? resolve(destArg) : join(opencodeConfigDir(), 'skills')
const dest = join(skillsDir, folder)
const commandsDir = join(dirname(skillsDir), 'commands')
const commandTarget = join(commandsDir, 'bulletin.md')
const stampFile = '.bundle-stamp'
const plugin = JSON.parse(readFileSync(join(repo, '.claude-plugin', 'plugin.json'), 'utf8'))
const stamp = `${plugin.name}@${plugin.version}+opencode`

if (existsSync(dest)) {
  let owned = false
  try {
    owned = readFileSync(join(dest, stampFile), 'utf8').trim().startsWith(`${plugin.name}@`)
  } catch {}
  if (!owned) {
    console.error(
      `Refusing to replace ${dest}: it was not installed by this script. Remove it yourself or pass a different --dest.`,
    )
    process.exit(1)
  }
}

mkdirSync(skillsDir, { recursive: true })
const temp = join(skillsDir, `.${folder}.tmp-${process.pid}-${Date.now()}`)
let commandText = ''
try {
  rmSync(temp, { recursive: true, force: true })
  // Reuse every unchanged script from the main repo, then overlay this port's overrides and additions.
  cpSync(join(repo, 'scripts'), join(temp, 'scripts'), { recursive: true })
  cpSync(join(port, 'script'), join(temp, 'scripts'), { recursive: true })
  cpSync(join(repo, 'LICENSE'), join(temp, 'LICENSE'))
  mkdirSync(join(temp, '.claude-plugin'), { recursive: true })
  cpSync(join(repo, '.claude-plugin', 'plugin.json'), join(temp, '.claude-plugin', 'plugin.json'))
  const root = dest.replaceAll('\\', '/')
  const skills = join(here, 'skills')
  for (const name of [
    'dystopian-team-start-forum',
    'dystopian-team-how-to',
    'dystopian-team-forum-teams',
  ]) {
    const from = join(skills, name, 'SKILL.md')
    const to = join(temp, name, 'SKILL.md')
    mkdirSync(dirname(to), { recursive: true })
    writeFileSync(to, readFileSync(from, 'utf8').replaceAll(token, root))
  }
  writeFileSync(join(temp, stampFile), `${stamp}\n`)
  commandText = readFileSync(join(here, 'commands', 'bulletin.md'), 'utf8').replaceAll(token, root)
  rmSync(dest, { recursive: true, force: true })
  renameSync(temp, dest)
} catch (error) {
  rmSync(temp, { recursive: true, force: true })
  throw error
}

let ownCommand = true
if (existsSync(commandTarget)) {
  try {
    ownCommand = readFileSync(commandTarget, 'utf8').includes(`<!-- ${marker} -->`)
  } catch {
    ownCommand = false
  }
}
if (ownCommand) {
  mkdirSync(commandsDir, { recursive: true })
  writeFileSync(commandTarget, commandText)
} else {
  console.warn(
    `Left ${commandTarget} alone: it was not installed by this script, so /bulletin was not installed.`,
  )
}

console.log(`Installed Dystopian Team for OpenCode in ${dest}`)
console.log(
  'OpenCode discovers these skills: dystopian-team-start-forum, dystopian-team-how-to, dystopian-team-forum-teams',
)
console.log(
  'Use @dystopian-team-start-forum or ask to start a forum, or use /bulletin commands in OpenCode.',
)
console.log(
  'Turn off by removing the dystopian-team-bundled folder and the /bulletin command this script installed.',
)
