// OpenCode compatibility for the bundled Dystopian Team scripts.
//
// Dystopian Team stores each forum under the session that created it and expects a UUID. Claude Code exports
// CLAUDE_CODE_SESSION_ID, which is one. OpenCode exports OPENCODE_SESSION_ID instead and uses IDs such as
// `ses_...`. We derive a stable UUID from the OpenCode session ID so every command in that session reaches the
// same board. OpenCode subagents get their own session ID; their brief gives them the main session's board ID,
// which they pass as `--session`.
import { createHash } from 'node:crypto'

export const BOARD_ID = /^[0-9a-f-]{36}$/

/** Map an OpenCode session ID to the UUID Dystopian Team uses for its board. Existing UUIDs pass through. */
export function mapOpenCodeSession(id) {
  if (!id) return ''
  if (BOARD_ID.test(id)) return id
  const hex = createHash('sha256')
    .update(`dystopian-team/opencode-session/${id}`)
    .digest('hex')
    .slice(0, 32)
    .split('')
  hex[12] = '5'
  hex[16] = ((Number.parseInt(hex[16], 16) & 0x3f) | 0x80).toString(16)
  const value = hex.join('')
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20, 32)}`
}

/** Explicit --session wins; otherwise CLAUDE_CODE_SESSION_ID, otherwise a UUID derived from OPENCODE_SESSION_ID. */
export function resolveSession(explicit, env = process.env) {
  if (explicit) return explicit
  if (env.CLAUDE_CODE_SESSION_ID) return env.CLAUDE_CODE_SESSION_ID
  return mapOpenCodeSession(env.OPENCODE_SESSION_ID ?? '')
}
