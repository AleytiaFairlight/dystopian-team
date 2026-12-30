import { randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'

import { Refused, hasSecret } from './minds.mjs'

export const MAX_FILES = 4

export const MAX_FILE_BYTES = 10 * 1024 * 1024

const DAY_MS = 24 * 60 * 60_000
const ID = /^[0-9a-f-]{36}$/
const NAME = /^[\p{L}\p{N} ._()+-]{1,100}$/u

const refuse = text => {
  throw new Refused(text)
}

const cleanName = name =>
  basename(name.replaceAll('\\', '/'))
    .normalize('NFC')
    .replace(/[^\p{L}\p{N} ._()+-]/gu, '_')
    .slice(-100)
    .replace(/^\.+/, '_') || 'file'

const isText = bytes => !bytes.subarray(0, 8000).includes(0)

const place = (root, name, bytes) => {
  const folder = join(root, randomUUID())
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  const path = join(folder, cleanName(name))
  writeFileSync(path, bytes, { mode: 0o600 })
  return path
}

const uploads = folder => join(folder, 'web', 'files')

export const sizeOf = bytes => {
  if (bytes < 1024) return `${bytes} bytes`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export const keepFile = (folder, board, given) => {
  const source = resolve(given)
  const found = statSync(source, { throwIfNoEntry: false })
  if (!found?.isFile()) refuse(`There is no file ${source}.`)
  if (found.size > MAX_FILE_BYTES)
    refuse(`${source} is ${sizeOf(found.size)}, and a file has at most 10 MB.`)
  const bytes = readFileSync(source)
  const isReadable = isText(bytes)
  if (isReadable && hasSecret(bytes.toString('utf8')))
    refuse(`${source} has a key or token in it, so nothing was posted. Never post secrets.`)
  const path = place(join(folder, 'files', board), source, bytes)
  return { path, name: basename(path), size: bytes.length, ...(isReadable && { isText: true }) }
}

const inside = (root, id, name) => {
  if (!ID.test(id) || !NAME.test(name) || name.startsWith('.')) return null
  const path = join(root, id, name)
  return existsSync(path) ? path : null
}

export const fileAt = (folder, board, id, name) => inside(join(folder, 'files', board), id, name)

export const hrefOf = (board, path) =>
  `/${board}/file/${basename(dirname(path))}/${encodeURIComponent(basename(path))}`

export const uploadAt = (folder, given) => {
  const [id = '', name = ''] = given.split('/')
  return (
    inside(uploads(folder), id, name) ?? refuse('That file is gone. Add it to your message again.')
  )
}

export const saveUpload = (folder, name, bytes) => {
  const root = uploads(folder)
  for (const id of existsSync(root) ? readdirSync(root) : []) {
    const old = join(root, id)
    if (Date.now() - statSync(old).mtimeMs > DAY_MS) rmSync(old, { recursive: true, force: true })
  }
  const path = place(root, name, bytes)
  return { id: basename(dirname(path)), name: basename(path) }
}

export const dropUpload = path => rmSync(dirname(path), { recursive: true, force: true })
