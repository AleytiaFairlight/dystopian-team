import {
  existsSync,
  linkSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'

const LONG_MS = 60 * 60_000

export const locksIn = root => {
  if (!existsSync(root)) return []
  return readdirSync(root)
    .filter(name => name.endsWith('.json'))
    .flatMap(name => {
      try {
        return [{ ...JSON.parse(readFileSync(join(root, name), 'utf8')), file: join(root, name) }]
      } catch {
        return []
      }
    })
    .sort((one, two) => one.at.localeCompare(two.at))
}

export const isLong = ({ at }) => Date.now() - Date.parse(at) > LONG_MS

export const takeLock = (root, name, by) => {
  mkdirSync(root, { recursive: true, mode: 0o700 })
  const file = join(root, `${encodeURIComponent(name.toLowerCase())}.json`)
  const draft = join(root, `${randomUUID()}.new`)
  const mine = { name, by, at: new Date().toISOString() }
  writeFileSync(draft, JSON.stringify(mine), { mode: 0o600 })
  try {
    linkSync(draft, file)
    return { isMine: true, lock: mine }
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    const lock = locksIn(root).find(one => one.file === file)
    if (!lock) return takeLock(root, name, by)
    return { isMine: lock.by.toLowerCase() === by.toLowerCase(), lock }
  } finally {
    rmSync(draft, { force: true })
  }
}

export const freeLock = ({ file }) => rmSync(file, { force: true })
