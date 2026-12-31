import { withoutQuotes } from './quotes.mjs'

export const SHOWN = 1500

export const SHOWN_IF_TAGGED = 6000

const SETTLE_MS = 60_000
const NAMES_SHOWN = 4

const EMPTY = { count: 0, notes: 0, edits: 0, rounds: 0, brief: '', shown: [], just: [], read: {} }

const same = (one, two) => one.toLowerCase() === two.toLowerCase()

const postsOf = thread => [thread, ...thread.replies]

export const withoutCode = text => text.replace(/```[\s\S]*?```|`[^`\n]*`/g, '')

const exactly = name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const isNamed = (text, name) =>
  new RegExp(`(?<![\\p{L}\\p{N}])@${exactly(name)}(?![-_]?[\\p{L}\\p{N}])`, 'iu').test(
    withoutQuotes(text),
  )

export const isSpokenTo = (text, name) => {
  const exact = exactly(name)
  const said = `(?:^|[.!?\\n]\\s*)${exact}[,:]|, ${exact}(?=[.!?]|\\s*$)`
  return new RegExp(said, 'iu').test(withoutCode(text))
}

const saved = text => {
  try {
    const found = JSON.parse(text)
    return typeof found === 'object' && found ? found : null
  } catch {
    return null
  }
}

export const recordFrom = (text, first) => {
  const known = saved(text)
  if (known?.first === first) return { ...EMPTY, ...known }
  if (known) return { ...EMPTY, first, brief: known.brief ?? '' }
  const [count, start = first] = text.split(' ')
  const lines = start === first ? Number(count) || 0 : 0
  return { ...EMPTY, first, count: lines, notes: lines, edits: lines }
}

const placesIn = thread =>
  postsOf(thread).map((post, index) => ({ thread, post, number: index + 1 }))

const lastRead = (thread, name, record, shown) => {
  const posts = postsOf(thread)
  let read = record.read[thread.id] ?? 0
  while (posts[read] && (same(posts[read].from, name) || shown.has(read + 1))) read++
  return read
}

export function newsFor({
  name,
  threads,
  shouts = [],
  record,
  size,
  now = Date.now(),
  isMain = false,
  isPerson = post => same(post.from, 'user'),
  follows = [],
  since = record.count,
}) {
  const known = new Set(record.shown)
  const isFresh = line => line > since && !known.has(line)
  const isTheirs = ({ edited }) => isPerson({ from: edited.by, key: edited.key, line: edited.line })
  const isSettled = post => isTheirs(post) || now - Date.parse(post.edited.at) >= SETTLE_MS

  const lineOf = ({ post }) => {
    if (!same(post.from, name) && isFresh(post.line)) return post.line
    const { edited } = post
    if (!edited || same(edited.by, name) || known.has(edited.line)) return 0
    return edited.line > record.edits && isSettled(post) ? edited.line : 0
  }

  const interestIn = ({ thread, post }, isMine, isEdit) => {
    if (isEdit && isTheirs(post)) return 'full'
    if (isPerson(post) || post.everyone || isNamed(post.text, name)) return 'full'
    if (isMain) return null
    if (same(post.from, name) || follows.includes(thread.id)) return 'full'
    if (same(thread.from, name)) return 'full'
    return isMine && (post !== thread || post.edited) ? 'short' : null
  }

  const found = threads.flatMap(thread => {
    const isMine = postsOf(thread).some(post => same(post.from, name))
    return placesIn(thread).flatMap(place => {
      const line = lineOf(place)
      const isEdit = line !== place.post.line
      const interest = line ? interestIn(place, isMine, isEdit) : null
      return interest ? [{ ...place, line, interest, isEdit }] : []
    })
  })

  const full = found.filter(one => one.interest === 'full').sort((one, two) => one.line - two.line)

  const brief = found.filter(one => one.interest === 'short')
  const short = [...new Set(brief.map(one => one.thread))].map(thread => {
    const places = brief.filter(one => one.thread === thread)
    const names = places.map(({ post, isEdit }) => (isEdit ? post.edited.by : post.from))
    return { thread, count: places.length, names: [...new Set(names)].slice(0, NAMES_SHOWN) }
  })

  const loud = shouts.filter(one => isFresh(one.line))

  const read = Object.fromEntries(
    threads.flatMap(thread => {
      const seen = new Set(full.filter(one => one.thread === thread).map(one => one.number))
      const last = lastRead(thread, name, record, seen)
      return last ? [[thread.id, last]] : []
    }),
  )

  const waiting = threads
    .flatMap(postsOf)
    .filter(post => post.edited && post.edited.line > record.edits && !isSettled(post))
    .map(post => post.edited.line)

  const edits = Math.min(size, ...waiting.map(line => line - 1))
  const fresh = [...found, ...loud].map(one => one.line)
  const editsShown = full.flatMap(({ post }) => (post.edited ? [post.edited.line] : []))

  return {
    full,
    short,
    loud,
    count: full.length + loud.length + short.reduce((sum, one) => sum + one.count, 0),
    fresh,
    lines: [...new Set([...record.shown, ...fresh, ...editsShown])],
    read,
    edits,
  }
}

export const seenAfter = (record, { fresh, lines, read, edits }, size) => ({
  ...record,
  just: fresh,
  count: size,
  notes: size,
  edits,
  read: { ...record.read, ...read },
  shown: lines.filter(line => line > edits),
})

export const notedAfter = (record, { lines, read, edits }, size) => ({
  ...record,
  notes: size,
  edits,
  read: { ...record.read, ...read },
  shown: lines.filter(line => line > Math.min(record.count, edits)),
})

export const readAfter = (record, thread, from, to) => {
  const places = placesIn(thread).slice(from - 1, to)
  const lines = places.flatMap(({ post }) => [
    post.line,
    ...(post.edited ? [post.edited.line] : []),
  ])
  const just = lines.filter(line => line > record.count && !record.shown.includes(line))
  const known = record.read[thread.id] ?? 0
  const read = from <= known + 1 ? Math.max(known, to) : known
  return {
    ...record,
    just,
    shown: [...record.shown, ...just],
    read: { ...record.read, [thread.id]: read },
  }
}

export const shortLine = ({ thread, count, names }, name) =>
  `#${thread.id} ${thread.title}: ${count} new ${count === 1 ? 'message' : 'messages'} from ${names.join(', ')}. Read ${count === 1 ? 'it' : 'them'} with: read ${thread.id} --new --from "${name}"`
