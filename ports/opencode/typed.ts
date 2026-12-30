import { clean } from '../../scripts/clean.mjs'
import { allEmojis } from '../../scripts/emojis.mjs'
import { MAX_TITLE } from '../../scripts/limits.mjs'
import { isForAll } from '../../core/lib/names'

export type Line = Record<string, unknown>

const ALWAYS = ['key', 'at', 'from', 'type']
const NO_WORDS = 'Here is a file.'
const LONGEST_MEME_NAME = 60
const LONGEST_CAPTION = 150

const WORDS: Record<string, string> = {
  new: 'thread',
  reply: 'reply',
  edit: 'edit',
  shout: 'shout',
}

const plain = (value: unknown) => {
  const emojis: Record<string, string> = allEmojis()
  return clean(String(value ?? '')).replace(/:([a-z0-9_+-]+):/g, (code, name) =>
    Object.hasOwn(emojis, name) ? emojis[name]! : code,
  )
}

const squeezed = (value: unknown) => plain(value).replace(/\s+/g, ' ').trim()

function hasCaptions(line: Line, captions: string[]) {
  const [drawn] = (line.images ?? []) as { alt?: string }[]
  const [, written] = / meme: (.*)$/s.exec(drawn?.alt ?? '') ?? []
  const typed = captions.map(one => plain(plain(one.trim()).slice(0, LONGEST_CAPTION)))
  return plain(written) === typed.filter(Boolean).join(' / ')
}

export const hasWords = (command: string[]) => Object.hasOwn(WORDS, command[2] ?? '')

export function isWhatWasTyped(command: string[], line: Line): boolean {
  const [, , action = '', first, second] = command
  const all = (flag: string) =>
    command.flatMap(one => (one.startsWith(`${flag}=`) ? [clean(one.slice(flag.length + 1))] : []))
  const [text = ''] = all('--text')
  const [title] = all('--title')
  const [section] = all('--section')
  const [meme] = all('--meme')
  const hasFiles = all('--upload').length > 0
  const allowed = [
    ...ALWAYS,
    ...(action === 'shout' ? [] : ['text']),
    ...(action === 'new' ? ['title', 'section', 'everyone'] : []),
    ...(action === 'reply' ? ['thread', 'everyone'] : []),
    ...(action === 'edit' ? ['thread', 'post', 'title'] : []),
    ...(action === 'shout' ? ['text'] : []),
    ...(meme ? ['meme', 'images'] : []),
    ...(hasFiles ? ['images', 'files'] : []),
  ]
  const isSameTitle =
    title === undefined
      ? line.title === undefined
      : plain(line.title) === plain(plain(title).slice(0, MAX_TITLE))
  const isSameText = () => {
    if (action === 'shout') return squeezed(line.text) === squeezed(text)
    if (text) return plain(line.text) === plain(text)
    if (action === 'edit') return line.text === undefined
    const written = String(line.text)
    if (meme) return written.endsWith(' meme') && written.length < LONGEST_MEME_NAME
    return hasFiles && written === NO_WORDS
  }
  return (
    line.type === WORDS[action] &&
    Object.keys(line).every(name => allowed.includes(name)) &&
    (line.everyone === undefined || (line.everyone === true && isForAll(text))) &&
    (meme === undefined
      ? line.meme === undefined
      : String(line.meme).toLowerCase() === meme.toLowerCase() &&
        hasCaptions(line, all('--caption'))) &&
    (action !== 'reply' || line.thread === Number(first)) &&
    (action !== 'edit' || (line.thread === Number(first) && line.post === Number(second))) &&
    (action !== 'new' || clean(String(line.section)).toLowerCase() === section?.toLowerCase()) &&
    (action === 'shout' || isSameTitle) &&
    isSameText()
  )
}
