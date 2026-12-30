// Direct web-reply handling for the OpenCode port of Dystopian Team.
//
// Claude Code's hooks poll the signed letters the web page leaves in ~/.claude/bulletins/web and apply them as
// the user. The OpenCode port has no hooks, so serve.mjs calls handleOpenCodeLetter() directly. The browser
// still signs every payload with the page key, and the posts are written through the normal bulletin CLI as User.
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const BULLETIN = join(HERE, 'bulletin.mjs')
const TEAMS = join(HERE, 'teams.mjs')
const FOLDER = join(homedir(), '.claude', 'bulletins')
const WEB = join(FOLDER, 'web')
const same = (one, two) => String(one).toLowerCase() === String(two).toLowerCase()

export function readWebKey(board) {
  try {
    return readFileSync(join(WEB, `${board}.key`), 'utf8').trim()
  } catch {
    return ''
  }
}

/** The browser key in the page URL. Kept on disk beside the web waiting files so the server can verify posts. */
export function webKeyFor(board) {
  const known = readWebKey(board)
  if (known) return known
  mkdirSync(WEB, { recursive: true, mode: 0o700 })
  const key = `${randomUUID()}${randomUUID()}`
  writeFileSync(join(WEB, `${board}.key`), `${key}\n`, { mode: 0o600 })
  return key
}

export const signWebPayload = (key, payload) =>
  createHash('sha256').update(`${key}\n${payload}\n${key}`).digest('hex')

export function verifyWebSignature(key, payload, signature) {
  if (!key || typeof signature !== 'string') return false
  const expected = signWebPayload(key, payload)
  if (expected.length !== signature.length) return false
  return timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
}

function invoke(file, args, input) {
  try {
    const stdout = execFileSync(process.execPath, [file, ...args], {
      encoding: 'utf8',
      input,
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim()
    return { ok: true, stdout, stderr: '' }
  } catch (error) {
    return {
      ok: false,
      stdout: String(error.stdout ?? '').trim(),
      stderr: String(error.stderr ?? error.message ?? '').trim(),
    }
  }
}

const run = (args, input) => invoke(BULLETIN, args, input)
const runTeams = (args, input) => invoke(TEAMS, args, input)

const messageOf = result => result.stderr || result.stdout || 'The forum command failed.'
const userArgs = (board, key) => ['--session', board, '--from', 'User', '--key', key]
const freshKey = () => randomUUID()
const memeArgs = meme =>
  meme?.id ? [`--meme=${meme.id}`, ...(meme.captions ?? []).map(one => `--caption=${one}`)] : []
const failed = (prefix, result) => ({ error: `${prefix}: ${messageOf(result).slice(0, 200)}` })

function categoriesIn(board) {
  const result = run(['categories', '--session', board])
  if (!result.ok) return []
  return result.stdout
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('No categories'))
    .map(line => line.split(/ \(/)[0].trim())
    .filter(Boolean)
}

function ensureCategory(board, given) {
  const name = String(given?.name ?? '')
    .trim()
    .slice(0, 40)
  if (!name) return { error: 'The new category needs a name.' }
  const known = categoriesIn(board).find(one => same(one, name))
  if (known) return { name: known }
  const args = [
    'category',
    ...userArgs(board, freshKey()),
    '--about',
    String(given.about ?? '').trim() || 'Added by the user',
    ...(given.parent ? ['--in', String(given.parent)] : []),
    '--',
    name,
  ]
  const result = run(args)
  if (!result.ok) return failed("The category wasn't created", result)
  return { name }
}

function defaultSection(board) {
  return categoriesIn(board)[0] ?? null
}

function reply(board, letter) {
  const thread = Number(letter.thread)
  const text = String(letter.text ?? '')
  if (!Number.isInteger(thread) || thread < 1)
    return { error: 'There is no thread ' + letter.thread + '.' }
  if (!text.trim() && !letter.meme?.id) return { error: 'Write something first.' }
  const result = run([
    'reply',
    String(thread),
    ...userArgs(board, freshKey()),
    ...memeArgs(letter.meme),
    `--text=${text}`,
  ])
  if (!result.ok) return failed("Your reply wasn't saved", result)
  const read = run(['read', String(thread), '--session', board])
  const posts = read.ok ? read.stdout.split(/\r?\n/).filter(Boolean).length - 1 : 1
  return { post: Math.max(1, posts) }
}

function startThread(board, start) {
  const title = String(start?.title ?? '').trim()
  const text = String(start?.text ?? '')
  if (!title || (!text.trim() && !start?.meme?.id))
    return { error: 'A thread needs a title and a message.' }
  let section = String(start.section ?? '').trim()
  if (start.category) {
    const made = ensureCategory(board, start.category)
    if ('error' in made) return made
    section = made.name
  }
  if (!section) {
    const known = defaultSection(board)
    if (known) section = known
    else {
      const made = ensureCategory(board, {
        name: 'from the user',
        about: 'Threads started by the user',
      })
      if ('error' in made) return made
      section = made.name
    }
  }
  const args = [
    'new',
    ...userArgs(board, freshKey()),
    ...memeArgs(start.meme),
    '--section',
    section,
    '--title',
    title,
    `--text=${text}`,
  ]
  const result = run(args)
  if (!result.ok) return failed("Your thread wasn't saved", result)
  const found = /Started thread (\d+)/.exec(result.stdout)
  return { post: found ? Number(found[1]) : result.stdout }
}

const STAFF_ACTS = ['hire', 'open', 'leave', 'rehire', 'close', 'rename', 'nickname']
const UNCHANGED_TEAM = 'The team was not changed.'

function staffDetails(staff) {
  const { act, how, reason, person, replacement, lead, title, badge } = staff
  if (act === 'nickname') return { nickname: title }
  if (act === 'rename') return { name: title, badge, lead }
  if (act === 'hire') return person
  return act === 'leave' ? { how, reason, replacement } : {}
}

function changeStaff(staff) {
  const { act, team, name = '', opening = '', person } = staff ?? {}
  if (!team) return { error: UNCHANGED_TEAM }
  const wanted = act === 'hire' ? (person?.name ? 'hire' : 'open') : act
  if (!STAFF_ACTS.includes(wanted)) return { error: UNCHANGED_TEAM }
  const whole = act === 'hire' || act === 'rename'
  const who = act === 'close' ? [opening] : whole ? [] : [name]
  const result = runTeams([wanted, team, ...who], JSON.stringify(staffDetails(staff)))
  if (!result.ok) return { error: (messageOf(result) || UNCHANGED_TEAM).slice(0, 300) }
  return { post: result.stdout }
}

/** Apply a letter from the web page as User. Returns { post } on success or { error } to show in the page. */
export function performUserAction(board, letter) {
  if (letter.phone) return { error: 'Phone access is not available in the OpenCode port yet.' }
  if (letter.category) {
    const wanted = String(letter.category.name ?? '').trim()
    if (categoriesIn(board).some(one => same(one, wanted)))
      return { error: `There is already a category called ${wanted}.` }
    const made = ensureCategory(board, letter.category)
    return 'error' in made ? made : { post: `Created the category ${made.name}.` }
  }
  if (letter.rename !== undefined) {
    const result = run([
      'rename',
      ...userArgs(board, freshKey()),
      `--title=${String(letter.rename)}`,
    ])
    return result.ok ? { post: result.stdout } : failed("The board wasn't renamed", result)
  }
  if (letter.order) {
    const result = run(['order', ...userArgs(board, freshKey()), '--', ...letter.order.map(String)])
    return result.ok
      ? { post: result.stdout || 'Saved the order of the categories.' }
      : failed("The order wasn't saved", result)
  }
  if (letter.move) {
    const result = run([
      'move',
      String(letter.move.thread),
      ...userArgs(board, freshKey()),
      '--section',
      String(letter.move.section),
    ])
    return result.ok ? { post: result.stdout } : failed("The thread wasn't moved", result)
  }
  if (letter.profile) {
    const result = run([
      'profile',
      ...userArgs(board, freshKey()),
      `--profile=${JSON.stringify(letter.profile)}`,
    ])
    return result.ok
      ? { post: result.stdout || 'Saved your profile.' }
      : failed("Your profile wasn't saved", result)
  }
  if (letter.shout) {
    const text = String(letter.shout.text ?? '').trim()
    if (!text) return { error: 'Write something first.' }
    const result = run(['shout', ...userArgs(board, freshKey()), `--text=${text}`])
    return result.ok ? { post: 1 } : failed("Your shout wasn't saved", result)
  }
  if (letter.permit) {
    const name = String(letter.permit.name ?? '').trim()
    if (!name) return { error: 'Say who this is for.' }
    const args = [
      'permit',
      ...userArgs(board, freshKey()),
      ...(letter.permit.isAllowed ? [] : ['--off']),
      '--',
      name,
    ]
    const result = run(args)
    return result.ok
      ? { post: result.stdout || 'Saved.' }
      : failed("The permission wasn't saved", result)
  }
  if (letter.reaction) {
    const { thread, post, emoji } = letter.reaction
    const result = run([
      'react',
      String(thread),
      String(post),
      ...userArgs(board, freshKey()),
      `--emoji=${emoji}`,
    ])
    return result.ok ? { post: Number(post) } : failed("Your reaction wasn't saved", result)
  }
  if (letter.staff) return changeStaff(letter.staff)
  if (letter.start) return startThread(board, letter.start)
  if (letter.mind) return { error: 'This action is not available in the OpenCode port yet.' }
  if (letter.thread !== undefined) return reply(board, letter)
  return { error: 'The forum did not understand that action.' }
}

/** Verify a signed browser envelope and apply it. Called by serve.mjs in place of the Claude Code hook bridge. */
export function handleOpenCodeLetter(board, envelope) {
  const key = readWebKey(board)
  if (!key || !verifyWebSignature(key, envelope.payload, envelope.signature))
    return { error: 'This page lost its connection. Run /bulletin page again to open it.' }
  let letter
  try {
    letter = JSON.parse(envelope.payload)
  } catch {
    return { error: "Couldn't read the reply." }
  }
  if (letter.id !== envelope.id || letter.board !== board)
    return { error: 'This page belongs to another board.' }
  if (typeof letter.at !== 'number' || Math.abs(Date.now() - letter.at) > 20_000)
    return { error: 'This reply is too old. Refresh the page and try again.' }
  return performUserAction(board, letter)
}
