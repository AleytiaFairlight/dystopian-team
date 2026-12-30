import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const MANIFEST = join(import.meta.dirname, '..', '.claude-plugin', 'plugin.json')

export const { version: VERSION } = JSON.parse(readFileSync(MANIFEST, 'utf8'))

export const SERVER = `bulletin-${VERSION}`

export const isNewer = (one, two) =>
  one.localeCompare(two, 'en', { numeric: true, sensitivity: 'base' }) > 0
