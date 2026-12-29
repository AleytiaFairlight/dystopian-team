import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// The bundled OpenCode port carries its version in manifest.json; a full upstream plugin checkout has plugin.json.
const bundled = join(import.meta.dirname, '..', 'manifest.json')
export const MANIFEST = existsSync(bundled)
  ? bundled
  : join(import.meta.dirname, '..', '.claude-plugin', 'plugin.json')

export const SERVER = `bulletin-${JSON.parse(readFileSync(MANIFEST, 'utf8')).version}`
