#!/usr/bin/env node
import './node20-compat.mjs'
// Human-side /bulletin helper for the OpenCode port. The main session runs it from its shell tool, so it sees
// OPENCODE_SESSION_ID and maps it to the same board its agents use. Posts are written as User.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { BOARD_ID, resolveSession } from './opencode-compat.mjs'
import { performUserAction } from './opencode-web.mjs'

const HERE = import.meta.dirname
const BULLETIN = join(HERE, 'bulletin.mjs')
const USAGE =
  'Use: /bulletin, /bulletin read <thread>, /bulletin page, /bulletin reply <thread> <message>, /bulletin new <title> | <message>, /bulletin shout <message>, /bulletin memes [words], /bulletin meme <thread> <meme> | <caption> | <caption>, /bulletin everyone <name>, /bulletin no-everyone <name>, /bulletin clear'

const fail = message => {
  console.error(message)
  process.exit(1)
}

const board = resolveSession(undefined, process.env)
if (!BOARD_ID.test(board))
  fail('Run /bulletin from an OpenCode session (OPENCODE_SESSION_ID is not set).')

const bulletin = args => {
  try {
    return execFileSync(process.execPath, [BULLETIN, ...args], { encoding: 'utf8' }).trim()
  } catch (error) {
    fail(String(error.stderr ?? '').trim() || String(error.stdout ?? '').trim() || error.message)
  }
}

const apply = (letter, success) => {
  const result = performUserAction(board, letter)
  if ('error' in result) fail(result.error)
  console.log(success(result.post))
}

const [command = '', ...rest] = process.argv.slice(2)
const raw = rest.join(' ').trim()

if (!command) {
  const threads = bulletin(['threads', '--session', board])
  const shouts = bulletin(['shouts', '--session', board])
  console.log(threads || 'No threads.')
  if (shouts && shouts !== 'No shouts yet.') console.log(`\nShoutbox:\n${shouts}`)
  console.log(
    '\nUse /bulletin read <thread>, /bulletin page, or /bulletin reply <thread> <message>.',
  )
} else if (
  command === 'threads' ||
  command === 'questions' ||
  command === 'shouts' ||
  command === 'categories'
) {
  console.log(bulletin([command, '--session', board, ...rest]))
} else if (command === 'read') {
  if (!rest[0]) fail(USAGE)
  console.log(bulletin(['read', String(rest[0]), '--session', board]))
} else if (command === 'page') {
  console.log(bulletin(['page', '--session', board]))
} else if (command === 'memes') {
  console.log(bulletin(['memes', '--session', board, ...(raw ? ['--search', raw] : [])]))
} else if (command === 'reply') {
  const thread = Number(rest[0])
  const text = rest.slice(1).join(' ').trim()
  if (!Number.isInteger(thread) || !text) fail(USAGE)
  apply({ thread, text }, () => `Replied in #${thread}.`)
} else if (command === 'new') {
  const cut = raw.indexOf('|')
  if (cut < 0) fail('Use: /bulletin new <title> | <message>')
  const title = raw.slice(0, cut).trim()
  const text = raw.slice(cut + 1).trim()
  if (!title || !text) fail('Use: /bulletin new <title> | <message>')
  apply({ start: { section: '', title, text } }, post => `Started thread ${post}.`)
} else if (command === 'shout') {
  if (!raw) fail(USAGE)
  apply({ shout: { text: raw } }, () => 'Shouted.')
} else if (command === 'meme') {
  const thread = Number(rest[0])
  const meme = rest[1]
  const captions = rest
    .slice(2)
    .join(' ')
    .split('|')
    .map(one => one.trim())
  if (!Number.isInteger(thread) || !meme || !captions.some(Boolean)) fail(USAGE)
  apply({ thread, text: '', meme: { id: meme, captions } }, () => `Posted ${meme} in #${thread}.`)
} else if (command === 'everyone' || command === 'no-everyone') {
  if (!raw) fail(USAGE)
  const isAllowed = command === 'everyone'
  apply(
    { permit: { name: raw, isAllowed } },
    () => `${raw} ${isAllowed ? 'can now' : 'can no longer'} tag @everyone.`,
  )
} else if (command === 'clear') {
  const file = join(homedir(), '.claude', 'bulletins', `${board}.jsonl`)
  if (!existsSync(file) || statSync(file).size === 0) console.log('The bulletin is already empty.')
  else {
    const archive = join(homedir(), '.claude', 'bulletins', 'archive')
    mkdirSync(archive, { recursive: true, mode: 0o700 })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const copy = join(archive, `${board}-${stamp}.jsonl`)
    copyFileSync(file, copy)
    writeFileSync(file, '')
    console.log(`Bulletin cleared. The old threads are kept in ${copy}`)
  }
} else {
  fail(USAGE)
}
